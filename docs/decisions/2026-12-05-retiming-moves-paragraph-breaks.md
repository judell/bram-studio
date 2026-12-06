# Re-timing a transcript may move its paragraph breaks

Status: decided and adopted 2026-12-05 · revisit if something comes to store paragraph numbers other than `words.para`

**Question:** When word timing re-times a transcript that already has
paragraphs (ioh, aiw), may its breaks move?

**Decision:** Yes. `time_words` re-runs `assign_paras` on the aligned
times, so breaks follow the real pauses. Jon, 2026-12-05 (session
`53dad73b`): "retime: ok".

<details><summary><b>Evidence</b></summary>

- "Breaks never move" (`schema.sql:90`; `9b83f54`, `5c7b664`) was about
  cuts: deleting words doesn't re-break paragraphs. It never covered
  re-timing.
- Only `words.para` stores a paragraph number. Edits are keyed by word id,
  clips by `audio_versions`, so re-breaking loses nothing.
- `97db194` (`time_words` in `serve_media.py`).
</details>

<details><summary><b>Alternatives</b></summary>

- **Keep whisper-era breaks.** They came from whisper's crammed times,
  where almost no pause was visible; nearly all breaks were the 120-word
  cap (see `2026-12-05-paragraph-pause-1-5s.md`).
</details>

**Revisit when:** anything starts storing paragraph numbers outside
`words.para`.
