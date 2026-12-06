# Word times come from CTC forced alignment, not from whisper

Status: decided 2026-12-05, not yet built · revisit if the compiled CTC aligner misplaces more than about 1% of words by over a second, or if word lengths matter in use

**Question:** Whisper's word times are wrong in every whisper model
measured. Where should Studio's word times come from: another engine's
times, a different whisper, or a forced aligner over whisper's own text;
and if an aligner, which one?

**Decision:** A forced aligner over the transcript's own words, using the
CTC model Studio already ships (NeMo conformer-small, `align.py`'s model):
true forced alignment, every word of the text placed, with a fixed
correction for its late bias (+0.05 s). Whisper stays the transcriber, for
the text. The sherpa-onnx `ForcedAligner` (Montreal Forced Aligner's
english_mfa model) is not adopted now: Jon, after listening to whisper,
CTC and MFA side by side on ioh paragraphs 3–5 (2026-12-05, session
`16738ea0`): "it's very hard for me to perceive a difference between CTC
and MFA. Both are clearly far superior to Whisper." With the two
indistinguishable by ear, the measurements decide, and CTC misplaces far
fewer words.

<details>
<summary><b>Evidence</b></summary>

Word starts against the consensus of Apple and Parakeet (two unrelated
engines that agree within 0.09 s median), over whole recordings: `ioh`
(48 min, 7,169 consensus words) and `aiw` (54 min, 6,478):

| | ioh typical error | ioh > 1 s off | aiw typical error | aiw > 1 s off | one recording |
|---|---|---|---|---|---|
| whisper large-v3-turbo | 0.48 s early | 17.3% | 0.28 s early | 9.4% | |
| CTC forced alignment | 0.064 s | 0.2% | 0.061 s | 0.1% | ~8.5 min (Python prototype) |
| MFA (sherpa-onnx), 5–15 s windows | 0.061 s | 1.3% | 0.066 s | 2.5% | ~20 s |

- **Every whisper model is off**, not just turbo. On aiw's first 12:40:
  turbo 0.28 s early (6.9% > 1 s), small.en 0.15 s (4.6%), large-v3
  0.34 s (20.4%). large-v3 also looped on both recordings (aiw from 12:43:
  "Yeah." and "He was the most..." about 1,250 times each).
- **Whisper puts words with no length** (5.5% of ioh, 11% of aiw) and
  words in silence (9–10%); CTC alignment 0–0.1% and 1.4–1.7%.
- **MFA's misses come in whole windows**, 1.5–5 s off: each window must
  match its text exactly, with no slack, so one disagreement throws the
  window. Shorter windows cut the tail by two-thirds; Kaldi still retried
  often, and one window failed. Out-of-dictionary words (names, brands,
  numbers; 1.8–2.8%) were not the main cause.
- **Against `word_edges`** (CTC cut points; independent of MFA only):
  whisper 28.7% > 0.5 s, MFA 16.3%.
- The prototype (`fa.py`) and the scorer ran in the session's scratchpad;
  the approach is explained in `docs/forced-alignment.md`.
</details>

<details>
<summary><b>Alternatives</b></summary>

- **Re-time from Apple or Parakeet's times** (copy where the words match,
  interpolate the rest). Only 71–79% of words have both engines' agreement
  to copy from, and it needs those engines installed and run on every
  source. Forced alignment times every word from the audio itself.
- **Make Apple the transcriber.** A text question, not a timing one; macOS
  26 only, no prompt for names. Left open.
- **A different whisper model.** All three measured have the problem;
  large-v3 is worse and loops.
- **MFA via sherpa-onnx `ForcedAligner`.** Not adopted: the larger tail
  above; it needs pause anchors from elsewhere to cut windows; and it's two
  weeks old. Kept in mind as a second pass for word lengths (it gives each
  word its real duration; CTC gives a brief extent) if lengths matter.
- **From the survey, not tried:** Qwen3-ForcedAligner (best published
  numbers, vendor's own; 0.9–1.7 GB); WhisperX, torchaudio MMS and
  ctc-forced-aligner (PyTorch, behind MFA in the one shared benchmark, MMS
  weights non-commercial); NeMo Forced Aligner (full NeMo toolkit);
  stable-ts (archived); whisper-timestamped (the DTW method measured late
  in `fc1fc9a`, AGPL); Gentle and aeneas (abandoned).
</details>

**Next:** building it into Studio is its own item: align after
transcribing (and after Use this or a typed correction changes words),
store the times on `words`, rebuild paragraph edges and clips from them,
and compile the search so a recording takes seconds, not minutes. Then
Other readings' Play can use the transcript's own times again, and
"playable: false" goes.

**Revisit when:** the built aligner misplaces more than about 1% of words
by over a second on a new recording, or word lengths turn out to matter
(then try MFA as a second pass inside the CTC windows).
