"""Word timing: CTC forced alignment of a transcript's own words against the audio.

    <ALIGN_PYTHON> forced_align.py <audio-16k.wav>  < words.json  > one JSON line per word

Studio's step (serve_media.py, align_words). stdin is the source's words in
order, [{"id", "text", "t0", "t1"}, ...], their current times used only as
hints for where each chunk's audio window starts. stdout is one line per word,
{"id", "t0", "t1", "score"}, then {"done": n, "secs"}. It reads no database:
the server snapshots the words and writes the times back itself, in one
transaction, only if the words haven't changed meanwhile.

    <ALIGN_PYTHON> forced_align.py <studio.db> <source> <audio-16k.wav> <out.json> [first_i last_i]

The trial's form, for score_alignment.py: reads the words from the database
(read-only) and writes {"words": [[id, text, t0, t1, score, db_t0, db_t1], ...],
"secs"}. Both forms give the same times.

How: the model is the one align.py already uses (NeMo conformer-small CTC,
sherpa-onnx export), run directly with onnxruntime to get per-frame log-probs
(40 ms frames, 1025 BPE tokens, blank = 1024). Every word of the transcript
gets a time: the text is given, only where it sits is found. Words are aligned
in chunks; each chunk's audio window starts where the previous chunk's
alignment ended, and the path may skip audio at either end of the window
(free start and end), not inside it. docs/forced-alignment.md explains it;
docs/decisions/2026-12-05-forced-aligner-choice.md has the measurements.

t0: the aligned start less BIAS, the model's measured lateness (+0.055 s on
ioh, +0.047 s on aiw against the Apple/Parakeet consensus).
t1: where the word's sound ends. CTC marks only the frames where a word's
pieces start, so a word would look one or two 40 ms slices long; its end is
the first pause after its last piece, found by align.py's quiet_after (both
bands, pauseMs from ALIGN_PAUSE_MS), capped at the next word's start.
Numbers are aligned as their spoken words ("2,500" as two thousand five
hundred; spelled), for the alignment only: the stored text keeps its digits.
Words with no letters that aren't numbers it reads (symbols, decimals) have
no pieces: they are placed between their neighbors, with no score.
score: mean log-prob of the word's piece frames (near 0 = clearly heard; very
negative = forced in where the model hears something else).

Runs under word timing's own venv (ALIGN_PYTHON in serve_media.py: Python
3.14, onnxruntime, kaldi-native-fbank, numpy), since onnxruntime has no wheels
for the speech-tools venv's Python 3.15.
"""
import json, os, re, sqlite3, sys, time, wave

import kaldi_native_fbank as knf
import numpy as np
import onnxruntime as ort

# align.py's quiet-finding (it imports sherpa-onnx only in its own main).
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import align  # noqa: E402

MODEL = os.environ.get("CTC_MODEL", os.path.expanduser(
    "~/.local/share/speech-models/sherpa-onnx-nemo-ctc-en-conformer-small"))
SR, HOP = 16000, 0.04
CHUNK = 60          # words per chunk
PAD_BEFORE, PAD_AFTER = 0.3, 8.0
BIAS = 0.05         # the model's late bias on word starts (seconds)
CRAMMED_AT_END = 1.0  # a chunk whose words reach this near its window's end is aligned again, wider
MAX_PAD_AFTER = 64.0

vocab = {}
for line in open(f"{MODEL}/tokens.txt", encoding="utf-8"):
    sym, idx = line.rstrip("\n").rsplit(" ", 1)
    vocab[sym] = int(idx)
BLANK = len(vocab) - 1
MAXP = max(len(s) for s in vocab)
sess = ort.InferenceSession(f"{MODEL}/model.onnx", providers=["CPUExecutionProvider"])


ONES = ("zero one two three four five six seven eight nine ten eleven twelve thirteen "
        "fourteen fifteen sixteen seventeen eighteen nineteen").split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def say_below_1000(n):
    out = []
    if n >= 100:
        out += [ONES[n // 100], "hundred"]
        n %= 100
        if not n:
            return out
    if n < 20:
        return out + [ONES[n]]
    return out + [TENS[n // 10]] + ([ONES[n % 10]] if n % 10 else [])


def say_number(n):
    # A cardinal, 0 to 999,999,999: "two thousand five hundred".
    if n == 0:
        return ["zero"]
    out = []
    for size, name in ((1_000_000, "million"), (1000, "thousand")):
        if n >= size:
            out += say_below_1000(n // size) + [name]
            n %= size
    return out + (say_below_1000(n) if n else [])


def spelled(word):
    # A number as it's said, for the alignment only (the stored text keeps
    # its digits): "2,500" two thousand five hundred, "1998." nineteen ninety
    # eight, "$2,000" two thousand dollars, "45%" forty five percent. None
    # when the word has letters or isn't a whole number this reads; such a
    # word, with no pieces, is placed between its neighbors (align_words).
    # One reading per number: a wrong one ("two hundred thirty eight" for
    # "two thirty-eight") still pins the word near where it's said.
    m = re.fullmatch(r"[\"'(]*(\$?)(\d{1,3}(?:,\d{3})+|\d+)(%?)[.,;:!?\"')]*", word.strip())
    if not m:
        return None
    dollar, digits, pct = m.groups()
    n = int(digits.replace(",", ""))
    if n >= 1_000_000_000:
        return None
    if not dollar and not pct and "," not in digits and len(digits) == 4 and 1100 <= n <= 2099:
        hi, lo = divmod(n, 100)  # a year, said in pairs
        if hi == 20 and lo < 10:
            words = say_number(n)  # 2004: two thousand four
        else:
            words = say_below_1000(hi) + (["hundred"] if lo == 0 else
                                          (["oh"] if lo < 10 else []) + say_below_1000(lo))
    else:
        words = say_number(n)
    return words + (["dollars"] if dollar else []) + (["percent"] if pct else [])


def tokens_of(word):
    # A number is aligned as its spoken words (spelled); each word's pieces
    # in turn, every first piece carrying the word mark.
    s = spelled(word)
    if s:
        return [t for w in s for t in tokens_of(w)]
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


def align_chunk(audio, words, t_start, t_end):
    # [(first piece's start, last piece's end, score) or None] per word.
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
            out.append((t_start + f[0] * HOP, t_start + (f[-1] + 1) * HOP, float(np.mean(scores[k]))))
        else:
            out.append(None)
    return out


def align_words(audio, words, log=None):
    # words: [(id, text, t0, t1)] in order, times as hints. Returns
    # [(t0, t1, score or None)] per word: starts less BIAS, ends in the quiet.
    dur = len(audio) / SR
    res = [None] * len(words)
    if not words:
        return res
    pos = max(0.0, words[0][2] - 2.0)
    for c in range(0, len(words), CHUNK):
        ch = words[c:c + CHUNK]
        span = max(ch[-1][3], ch[0][2]) - ch[0][2]
        lo = max(0.0, pos - PAD_BEFORE)
        # The window ends PAD_AFTER past where the hints put the chunk's last
        # word. Where the hints are far early (whisper, ~12 s at ioh 144 s),
        # the words are said past the window's end, and the search, which
        # must place them all inside it, crams them into its last moments
        # (2026-12-05: ioh words 401-419, 19 words in 1.7 s, said over 5.7).
        # So a chunk whose words reach the window's end is aligned again in a
        # window twice as long, until they stop short of it.
        pad = PAD_AFTER
        while True:
            hi = min(dur, max(lo + span + pad, ch[-1][3] + pad))
            got = align_chunk(audio, ch, lo, hi)
            reach = max((g[1] for g in got or [] if g), default=lo)
            if hi >= dur or reach < hi - CRAMMED_AT_END or pad >= MAX_PAD_AFTER:
                break
            pad *= 2
            if log:
                log(f"chunk {c // CHUNK}: words reach the window's end ({reach:.1f} of {hi:.1f}); widening")
        if got:
            for k, g in enumerate(got):
                res[c + k] = g
            ends = [g[1] for g in got if g]
            if ends:
                pos = max(ends)
        if log:
            log(f"chunk {c // CHUNK}: words {c}-{c + len(ch) - 1} window {lo:.1f}-{hi:.1f}")
    # Starts, less the model's lateness, never before the previous word's.
    starts, prev = [], 0.0
    for r in res:
        if r is not None:
            prev = max(prev, r[0] - BIAS)
        starts.append(prev if r is not None else None)
    # Ends: the first pause after the word's last piece, before the next
    # heard word's start (or the end of the audio).
    bands = align.split_bands(audio, SR)
    out = [None] * len(res)
    nxt = dur
    for k in range(len(res) - 1, -1, -1):
        r = res[k]
        if r is None:
            continue
        last = r[1] - HOP  # the last piece's frame
        end = align.quiet_after(bands, SR, last, max(last, nxt)) if nxt > last else r[1]
        out[k] = (starts[k], max(starts[k], min(end, nxt)), r[2])
        nxt = starts[k]
    # Words with no pieces (numbers, symbols): between their neighbors.
    for k in range(len(out)):
        if out[k] is None:
            before = next((out[j][1] for j in range(k - 1, -1, -1) if out[j]), words[k][2])
            after = next((out[j][0] for j in range(k + 1, len(out)) if out[j]), before)
            out[k] = (before, max(before, after), None)
    return out


def read_wav(path):
    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768


def main():
    t_begin = time.time()
    if len(sys.argv) == 2:  # Studio's form: words on stdin, times on stdout
        audio = read_wav(sys.argv[1])
        words = [(w["id"], w["text"], float(w["t0"]), float(w["t1"])) for w in json.load(sys.stdin)]
        got = align_words(audio, words)
        for w, (t0, t1, score) in zip(words, got):
            print(json.dumps({"id": w[0], "t0": round(t0, 3), "t1": round(t1, 3),
                              "score": None if score is None else round(score, 3)}))
        print(json.dumps({"done": len(words), "secs": round(time.time() - t_begin, 1)}), flush=True)
        return
    db, source, wav, out = sys.argv[1:5]
    rng = sys.argv[5:7]
    q = "SELECT id, text, t0, t1, i FROM words WHERE source = ?"
    args = [source]
    if rng:
        q += " AND i BETWEEN ? AND ?"; args += [int(rng[0]), int(rng[1])]
    words = sqlite3.connect(f"file:{db}?mode=ro", uri=True).execute(q + " ORDER BY i", args).fetchall()
    got = align_words(read_wav(wav), [w[:4] for w in words], log=lambda m: print(m, file=sys.stderr))
    json.dump({"words": [[w[0], w[1], round(r[0], 3), round(r[1], 3), None if r[2] is None else round(r[2], 3),
                          w[2], w[3]] for w, r in zip(words, got)], "secs": round(time.time() - t_begin, 1)},
              open(out, "w"))
    print(f"aligned {len(words)} words in {time.time() - t_begin:.1f}s", file=sys.stderr)


if __name__ == "__main__":
    main()
