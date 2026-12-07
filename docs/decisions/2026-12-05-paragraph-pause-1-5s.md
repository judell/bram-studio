# Paragraph pause is 1.5 s now that pauses are real

Status: decided 2026-12-05 for this machine's Settings · built-in default 1.5 s from 2026-12-07 · revisit when a recording breaks badly at 1.5 s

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

- **0.5 s** (the default until 2026-12-07): 176 short paragraphs, 23 of them under 10 words.
- **1.0 s:** still about half again as many as whisper-era.
</details>

<details>
<summary><b>Update 2026-12-07: 1.5 s is the built-in default</b></summary>

A second recording agrees. aiw-2, timed by Word timing on opening:
84 paragraphs at 1.5 s (74 with whisper's times), median 123 words, 2
under 10 words, longest 155. ioh at 1.5 s: 79, median 127. Its stored
times score like ioh's against the Apple/Parakeet consensus (typical
error 0.050 s, 0.2% more than 1 s off).

So `PODCAST_SETTINGS` in `serve_media.py` now defaults `paragraphPauseS`
to 1.5 s, and the README says so. Jon: "just do it". A machine that
has saved its own value keeps it (this one saved 1.5). One that hasn't
re-breaks its paragraphs at 1.5 s when the server next starts, since
the stored breaks no longer match the setting.
</details>

**Revisit when:** a recording breaks badly at 1.5 s.
