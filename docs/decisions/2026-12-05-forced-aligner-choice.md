# Word times come from CTC forced alignment, not from whisper

Status: decided 2026-12-05 · built 2026-12-05 (`97db194`) · revisit if the built CTC aligner misplaces more than about 1% of words by over a second, or if word lengths matter in use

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
| CTC forced alignment | 0.064 s | 0.2% | 0.061 s | 0.1% | ~8.5 min (Python prototype)¹ |
| MFA (sherpa-onnx), 5–15 s windows | 0.061 s | 1.3% | 0.066 s | 2.5% | ~20 s |

¹ The same code takes about 40 s; see the update below.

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

<details>
<summary><b>Update 2026-12-05: built</b></summary>

`time_words` in `serve_media.py` times
every word of a source after Transcribe, at startup for a transcript not
yet timed, and after Word timing installs (`97db194`). Cut edges go
between the aligned words (`328de06`), and Other readings play by the
transcript's own times (`777859a`).

- **Speed: nothing was compiled.** The unchanged code, in Word timing's
  Python 3.14 venv, timed ioh (48 min, 9,088 words) in 33.6 s and aiw
  (54 min, 9,116 words) in 40.2 s. The model is 28.2 s of ioh's time and
  the search 1.2 s, so compiling the search would save almost nothing.
  The prototype's 8.5 min was most likely a busy machine: whisper
  large-v3 was transcribing aiw during both trial runs. (The dropped
  `forced-align-fast` item.)
- **Accuracy, after one fix:** a chunk crammed at the end of its window
  (where whisper's times ran about 12 s early) is aligned again in a
  wider window. That removed the prototype's misses at ioh 153–157 s.
  Scored against the same consensus with `score_alignment.py`:

  | | typical error | 90% within | > 1 s off |
  |---|---|---|---|
  | ioh | 0.050 s | 0.128 s | 0.1% |
  | aiw | 0.051 s | 0.134 s | 0.1% |
  | aiw-2, stored (2026-12-07) | 0.050 s | 0.135 s | 0.2% |

  ioh's figures are from the times Studio stored. aiw's are from the
  same code run on its database outside Studio. aiw-2 (another project
  on the same recording, 8,931 words) is the times Studio stored when
  the project was opened on 2026-12-07: 93 s, slower than ioh's 39 s
  with the project's video loading alongside. All are inside the revisit
  line's 1%.
- **Still open:** short words between two touching joins ("Been", ioh
  2:04) get too narrow a cut, because CTC gives no real word lengths.
  This is the "word lengths" half of the revisit line.
</details>

**Revisit when:** the built aligner misplaces more than about 1% of words
by over a second on a new recording, or word lengths turn out to matter
(then try MFA as a second pass inside the CTC windows).
