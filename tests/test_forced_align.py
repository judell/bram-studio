"""forced_align.py's Viterbi search, and one real stretch (test-forced-align-viterbi).

    ~/.local/share/bram-studio/venv-align/bin/python -m unittest tests/test_forced_align.py

Word timing's confidence was end-to-end (score_alignment.py against the
Parakeet/Apple consensus; listening): a bug on rare inputs would barely move
an average over thousands of words. These check viterbi() itself:

- against an exhaustive search over every valid CTC path, on small random
  inputs: the same best score, and a valid path;
- repeated pieces (a blank between them), free start and end, and inputs
  with no possible path (the search returns no word pieces, and
  align_words places such words between their neighbors);
- align_chunk on ioh's "Google Clouds product" (docs/forced-alignment.md's
  example), against the times stored in ioh-3's studio.db.

Importing forced_align loads the CTC model, so this needs Word timing's
Python and the model; elsewhere it is skipped, saying why.
"""
import os
import random
import sqlite3
import sys
import unittest
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

try:
    import numpy as np
    import forced_align as fa
    SKIP = None
except Exception as e:  # no numpy, onnxruntime, kaldi-native-fbank or model here
    SKIP = (f"needs Word timing's Python and the CTC model ({type(e).__name__}: {e}); run with "
            "~/.local/share/bram-studio/venv-align/bin/python")

NEG = -1e30
TOKS = 4  # token ids 0..3 in the small random cases; blank is fa.BLANK


def states(toks):
    # viterbi()'s CTC states: blank, t1, blank, t2, ..., blank.
    lab = [fa.BLANK]
    for t in toks:
        lab += [t, fa.BLANK]
    return lab


def can_skip(lab, s):
    # s - 2 -> s skips a blank only into a token that differs from the one before.
    return s % 2 == 1 and s >= 3 and lab[s] != lab[s - 2]


def brute_best(lp, toks):
    # Every valid path, by enumeration: it starts at any frame in the first
    # blank or the first token (audio before is skipped), moves by stay, +1
    # or +2 (skip), and ends at any frame in the last token or the last blank
    # (audio after is skipped). Its score is the sum of its frames' log-probs.
    lab = states(toks)
    S, T = len(lab), lp.shape[0]
    best = NEG

    def walk(t, s, score):
        nonlocal best
        score += lp[t, lab[s]]
        if s >= S - 2 and score > best:
            best = score
        if t + 1 == T:
            return
        walk(t + 1, s, score)
        if s + 1 < S:
            walk(t + 1, s + 1, score)
        if s + 2 < S and can_skip(lab, s + 2):
            walk(t + 1, s + 2, score)

    for t0 in range(T):
        for s0 in (0, 1):
            if s0 < S:
                walk(t0, s0, 0.0)
    return best


def path_problem(lp, toks, path):
    # Why path is not a valid complete path, or None.
    lab = states(toks)
    S = len(lab)
    if not path:
        return "empty path"
    if path[0][1] not in (0, 1):
        return f"starts in state {path[0][1]}"
    if path[-1][1] not in (S - 1, S - 2):
        return f"ends in state {path[-1][1]} of {S}"
    for (t, s), (t2, s2) in zip(path, path[1:]):
        if t2 != t + 1:
            return f"frames {t} -> {t2}"
        step = s2 - s
        if step not in (0, 1, 2) or (step == 2 and not can_skip(lab, s2)):
            return f"state {s} -> {s2} at frame {t2}"
    return None


def score(lp, toks, path):
    lab = states(toks)
    return sum(lp[t, lab[s]] for t, s in path)


def random_lp(rng, T):
    # Log-probs over TOKS tokens and the blank (a softmax per frame); every
    # other vocabulary column is impossible.
    lp = np.full((T, fa.BLANK + 1), -1e4)
    logits = rng.normal(0, 2, size=(T, TOKS + 1))
    logp = logits - np.log(np.exp(logits).sum(1, keepdims=True))
    lp[:, :TOKS] = logp[:, :TOKS]
    lp[:, fa.BLANK] = logp[:, TOKS]
    return lp


def token_frames(path):
    # [(token index, frame)] for the path's token states.
    return [(s // 2, t) for t, s in path if s % 2]


@unittest.skipIf(SKIP, SKIP)
class Viterbi(unittest.TestCase):
    def test_matches_exhaustive_search(self):
        rng = np.random.default_rng(20261207)
        pick = random.Random(20261207)
        checked = 0
        for _ in range(250):
            T = pick.randint(2, 7)
            toks = [pick.randrange(TOKS) for _ in range(pick.randint(1, 3))]
            lp = random_lp(rng, T)
            best = brute_best(lp, toks)
            path = fa.viterbi(lp, toks)
            if best == NEG:
                self.assertFalse(token_frames(path), f"no path exists, got {path} for {toks}, T={T}")
                continue
            checked += 1
            self.assertIsNone(path_problem(lp, toks, path), f"{toks}, T={T}: {path}")
            self.assertAlmostEqual(score(lp, toks, path), best, places=9, msg=f"{toks}, T={T}: {path}")
        self.assertGreater(checked, 200)

    def test_repeated_piece_has_a_blank_between(self):
        # The same piece twice ("all" + "lot": one BPE piece ending one word
        # and starting the next is rarer, but a doubled letter piece isn't).
        lp = np.full((5, fa.BLANK + 1), -1e4)
        lp[:, 2] = np.log(0.9)  # piece 2 likely everywhere: the search would merge
        lp[:, fa.BLANK] = np.log(0.1)
        path = fa.viterbi(lp, [2, 2])
        self.assertIsNone(path_problem(lp, [2, 2], path))
        first = [t for k, t in token_frames(path) if k == 0]
        second = [t for k, t in token_frames(path) if k == 1]
        self.assertTrue(first and second, path)
        gap = [t for t, s in path if first[-1] < t < second[0]]
        self.assertTrue(gap and all(s == 2 for t, s in path if t in gap), f"no blank between: {path}")

    def test_repeated_piece_without_room_gives_no_pieces(self):
        # Two identical pieces need three frames (piece, blank, piece). In
        # two, there is no path: viterbi() returns a lone blank, no pieces,
        # so align_chunk times none of these words and align_words places
        # them between their neighbors.
        lp = np.zeros((2, fa.BLANK + 1))
        self.assertEqual(token_frames(fa.viterbi(lp, [2, 2])), [])
        self.assertEqual(len(token_frames(fa.viterbi(np.zeros((3, fa.BLANK + 1)), [2, 2]))), 2)

    def test_different_pieces_need_no_blank(self):
        lp = np.zeros((2, fa.BLANK + 1))
        self.assertEqual(token_frames(fa.viterbi(lp, [1, 2])), [(0, 0), (1, 1)])

    def test_free_start_and_end(self):
        # One piece, likely only at frames 5-6 of 12; blank likely elsewhere.
        # Audio before and after costs nothing, so the path is only there.
        lp = np.full((12, fa.BLANK + 1), -1e4)
        lp[:, fa.BLANK] = np.log(0.9)
        lp[:, 1] = np.log(0.01)
        lp[5:7, 1] = np.log(0.95)
        path = fa.viterbi(lp, [1])
        frames = [t for _, t in token_frames(path)]
        self.assertTrue(frames and set(frames) <= {5, 6}, path)
        self.assertTrue(all(5 <= t <= 6 for t, _ in path), f"path reaches outside 5-6: {path}")

    def test_more_pieces_than_frames(self):
        lp = np.zeros((2, fa.BLANK + 1))
        self.assertEqual(token_frames(fa.viterbi(lp, [0, 1, 2])), [])

    def test_one_piece_one_frame(self):
        lp = np.zeros((1, fa.BLANK + 1))
        self.assertEqual(fa.viterbi(lp, [3]), [(0, 1)])


IOH = os.path.join(ROOT, "projects", "ioh-3")
IOH_WAV = os.path.join(IOH, "work", "transcripts", "ioh", "audio-16k.wav")
IOH_DB = os.path.join(IOH, "studio.db")


@unittest.skipIf(SKIP, SKIP)
@unittest.skipUnless(os.path.isfile(IOH_WAV) and os.path.isfile(IOH_DB), "needs projects/ioh-3's wav and studio.db")
class RealStretch(unittest.TestCase):
    def test_google_clouds_product(self):
        # ioh words 392-402: "was I, um, as Google Clouds product manager for
        # part of", ~147-151 s. Stored times are word timing's (align_words
        # over 60-word chunks, starts less BIAS); this aligns the stretch
        # alone, in a window from 0.3 s before the first to 1 s after the last.
        db = sqlite3.connect(f"file:{IOH_DB}?mode=ro", uri=True)
        words = db.execute("SELECT id, text, t0, t1 FROM words WHERE source = 'ioh.mp4' "
                           "AND i BETWEEN 392 AND 402 ORDER BY i").fetchall()
        db.close()
        self.assertEqual([w[1] for w in words][4:7], ["Google", "Clouds", "product"])
        lo, hi = words[0][2] - 0.3, words[-1][3] + 1.0
        with wave.open(IOH_WAV) as w:
            sr = w.getframerate()
            w.setpos(int(lo * sr))
            audio = np.frombuffer(w.readframes(int((hi - lo) * sr)), np.int16).astype(np.float32) / 32768
        got = fa.align_chunk(audio, words, 0.0, hi - lo)
        self.assertTrue(got and all(got), got)
        starts = [lo + g[0] - fa.BIAS for g in got]
        self.assertEqual(starts, sorted(starts))
        for w, s in zip(words, starts):
            self.assertLess(abs(s - w[2]), 0.25, f"{w[1]!r}: {s:.3f} here, {w[2]:.3f} stored")


if __name__ == "__main__":
    unittest.main()
