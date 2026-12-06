"""Prototype: CTC forced alignment of a transcript's own words against the audio.

STATUS: still the prototype, saved from a scratchpad trial (2026-12-05); see
docs/decisions/2026-12-05-forced-aligner-choice.md and docs/forced-alignment.md.
It runs under a venv with onnxruntime and kaldi-native-fbank installed (not yet
Studio's speech-tools venv).

    <venv>/bin/python forced_align.py <studio.db> <source> <audio-16k.wav> <out.json> [first_i last_i]

The model is the one align.py already uses (NeMo conformer-small CTC, sherpa-onnx
export), run directly with onnxruntime to get per-frame log-probs (40 ms frames,
1025 BPE tokens, blank = 1024). Every word of the transcript gets a time: the text
is given, only where it sits is found. Words are aligned in chunks; each chunk's
audio window starts where the previous chunk's alignment ended, and the path may
skip audio at either end of the window (free start and end), not inside it.

Out: {"words": [[id, text, t0, t1, score, whisper_t0, whisper_t1], ...], "secs": ...}
score: mean log-prob of the word's token frames (near 0 = clearly heard; very
negative = forced in where the model hears something else).
"""
import json, os, re, sqlite3, sys, time, wave

import kaldi_native_fbank as knf
import numpy as np
import onnxruntime as ort

MODEL = os.path.expanduser("~/.local/share/speech-models/sherpa-onnx-nemo-ctc-en-conformer-small")
SR, HOP = 16000, 0.04
CHUNK = 60          # words per chunk
PAD_BEFORE, PAD_AFTER = 0.3, 8.0

vocab = {}
for line in open(f"{MODEL}/tokens.txt", encoding="utf-8"):
    sym, idx = line.rstrip("\n").rsplit(" ", 1)
    vocab[sym] = int(idx)
BLANK = len(vocab) - 1
MAXP = max(len(s) for s in vocab)
sess = ort.InferenceSession(f"{MODEL}/model.onnx", providers=["CPUExecutionProvider"])


def tokens_of(word):
    # Greedy longest match over the BPE vocab: first piece carries the word mark.
    w = re.sub(r"[^a-z']", "", word.lower().replace("’", "'"))
    out, i = [], 0
    while i < len(w):
        for j in range(min(len(w), i + MAXP), i, -1):
            piece = ("▁" if i == 0 else "") + w[i:j]
            if piece in vocab:
                out.append(vocab[piece]); i = j; break
        else:
            out.append(vocab.get("<unk>", 0)); i += 1
    return out


def logprobs(audio):
    opts = knf.FbankOptions()
    opts.frame_opts.dither = 0
    opts.frame_opts.snip_edges = False
    opts.frame_opts.samp_freq = SR
    opts.mel_opts.num_bins = 80
    fb = knf.OnlineFbank(opts)
    fb.accept_waveform(SR, (audio * 32768).tolist())
    fb.input_finished()
    f = np.stack([fb.get_frame(i) for i in range(fb.num_frames_ready)]).astype(np.float32)
    f = (f - f.mean(0, keepdims=True)) / (f.std(0, keepdims=True) + 1e-5)
    x = f.T[None]
    return sess.run(None, {"audio_signal": x, "length": np.array([x.shape[2]], np.int64)})[0][0]


def viterbi(lp, toks):
    # CTC states: blank, t1, blank, t2, ..., blank. Free start and end in time.
    S = 2 * len(toks) + 1
    lab = np.full(S, BLANK); lab[1::2] = toks
    skip = np.zeros(S, bool)
    for s in range(3, S, 2):
        skip[s] = lab[s] != lab[s - 2]
    T = lp.shape[0]
    NEG = -1e30
    dp = np.full(S, NEG); back = np.zeros((T, S), np.int8)  # 0 stay, 1 from s-1, 2 from s-2, 3 fresh start
    starts = np.zeros(T, np.int64)  # unused; start handled by state 3
    best_end, best_t, best_s = NEG, 0, 0
    for t in range(T):
        e = lp[t, lab]
        stay = dp
        one = np.concatenate(([NEG], dp[:-1]))
        two = np.where(skip, np.concatenate(([NEG, NEG], dp[:-2])), NEG)
        fresh = np.full(S, NEG); fresh[:2] = 0.0  # skip any audio before
        cand = np.stack([stay, one, two, fresh])
        arg = cand.argmax(0)
        dp = cand[arg, np.arange(S)] + e
        back[t] = arg
        for s in (S - 1, S - 2):  # skip any audio after
            if dp[s] > best_end:
                best_end, best_t, best_s = dp[s], t, s
    # Backtrack: frames per state.
    path = []
    t, s = best_t, best_s
    while t >= 0:
        path.append((t, s))
        a = back[t, s]
        if a == 3:
            break
        s -= (0, 1, 2)[a]
        t -= 1
    path.reverse()
    return path


def align(audio, words, t_start, t_end, offset):
    a = audio[int(t_start * SR):int(t_end * SR)]
    lp = logprobs(a)
    toks, owner = [], []
    for k, w in enumerate(words):
        for tk in tokens_of(w[1]):
            toks.append(tk); owner.append(k)
    if not toks:
        return None
    path = viterbi(lp, toks)
    frames = {}  # word index -> [frames]
    scores = {}
    for t, s in path:
        if s % 2:
            k = owner[s // 2]
            frames.setdefault(k, []).append(t)
            scores.setdefault(k, []).append(lp[t, toks[s // 2]])
    out = []
    for k, w in enumerate(words):
        if k in frames:
            f = frames[k]
            out.append((t_start + f[0] * HOP + offset, t_start + (f[-1] + 1) * HOP + offset, float(np.mean(scores[k]))))
        else:
            out.append(None)
    return out


def main():
    db, source, wav, out = sys.argv[1:5]
    rng = sys.argv[5:7]
    q = "SELECT id, text, t0, t1, i FROM words WHERE source = ?"
    args = [source]
    if rng:
        q += " AND i BETWEEN ? AND ?"; args += [int(rng[0]), int(rng[1])]
    words = sqlite3.connect(f"file:{db}?mode=ro", uri=True).execute(q + " ORDER BY i", args).fetchall()
    with wave.open(wav) as w:
        audio = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    dur = len(audio) / SR
    t0 = time.time()
    res = [None] * len(words)
    pos = max(0.0, words[0][2] - 2.0)
    for c in range(0, len(words), CHUNK):
        ch = words[c:c + CHUNK]
        span = max(ch[-1][3], ch[0][2]) - ch[0][2]
        lo = max(0.0, pos - PAD_BEFORE)
        hi = min(dur, max(lo + span + PAD_AFTER, ch[-1][3] + PAD_AFTER))
        got = align(audio, ch, lo, hi, 0.0)
        if got:
            for k, g in enumerate(got):
                res[c + k] = g
            ends = [g[1] for g in got if g]
            if ends:
                pos = max(ends)
        print(f"chunk {c // CHUNK}: words {c}-{c + len(ch) - 1} window {lo:.1f}-{hi:.1f}", file=sys.stderr)
    # Words with no tokens (numbers, symbols): between their neighbours.
    for k in range(len(res)):
        if res[k] is None:
            prev = next((res[j][1] for j in range(k - 1, -1, -1) if res[j]), words[k][2])
            nxt = next((res[j][0] for j in range(k + 1, len(res)) if res[j]), prev)
            res[k] = (prev, max(prev, nxt), None)
    json.dump({"words": [[w[0], w[1], round(r[0], 3), round(r[1], 3), None if r[2] is None else round(r[2], 3),
                          w[2], w[3]] for w, r in zip(words, res)], "secs": round(time.time() - t0, 1)},
              open(out, "w"))
    print(f"aligned {len(words)} words in {time.time() - t0:.1f}s", file=sys.stderr)


if __name__ == "__main__":
    main()
