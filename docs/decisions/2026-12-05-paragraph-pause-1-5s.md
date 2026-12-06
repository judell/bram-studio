# Paragraph pause is 1.5 s now that pauses are real

Status: decided 2026-12-05 for this machine's Settings · built-in default still 0.5 s (open) · revisit when the default is settled or another recording disagrees

**Question:** With aligned word times, the "a sentence ending in a pause
this long ends a paragraph" rule fires for the first time. What should
`paragraphPauseS` be?

**Decision:** 1.5 s, set in this machine's Settings › Podcast editing.
Jon, after looking at the counts: "the upshot is fewer longer
paragraphs". The built-in default (`serve_media.py:731`) stays 0.5 s
until we decide whether new installs get 1.5.

<details><summary><b>Evidence</b></summary>

ioh, after re-timing:

| pause | paragraphs | median words |
|---|---|---|
| 0.5 s | 176 | 40 (23 under 10) |
| 1.0 s | 106 | |
| 1.5 s | 79 | 127 |

- Before re-timing, ioh had 72 paragraphs at any threshold up to 1 s:
  whisper's crammed times hid the pauses, and nearly every break came
  from the 120-word cap.
- `forced-align-words-step` (worklist-history), `97db194`.
</details>

<details><summary><b>Alternatives</b></summary>

- **0.5 s** (the default): 176 short paragraphs, 23 of them under 10 words.
- **1.0 s:** still about half again as many as whisper-era.
</details>

**Revisit when:** the built-in default is decided, or aiw (or a new
recording) breaks badly at 1.5 s.
