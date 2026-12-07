# Decisions

One short file per decision: a choice between alternatives, with the
evidence behind it, that someone would otherwise re-argue or re-derive.
Decisions live here rather than in issues, so the tracker stays for work
and reports, and a decision doesn't sit open waiting for someone to
close it.

A decision note is not a design doc. Design docs describe how something
works. A decision note records what was chosen, what was rejected, and
the numbers that settled it.

## Writing one

Name it `YYYY-MM-DD-<slug>.md`, dated the day the decision was made, and
add it to the index below, newest first. Keep it short. Five minutes is
the target. Use the format in Bram's conventions
(`.claude/bram-reference/environment.md` §Decision notes).

**Superseding.** Don't rewrite an old note. Write a new one, and change
the old one's status line to `Status: superseded by <file> (YYYY-MM-DD)`.
The history of why is the point.

## Index

- [2026-12-07 — A decision note's dated update is folded, like its Evidence and Alternatives](2026-12-07-decision-note-updates-folded.md)
- [2026-12-05 — Studio's Settings gets Expand all, as Bram's does](2026-12-05-settings-expand-all.md)
- [2026-12-05 — Cut edges go between aligned words](2026-12-05-cut-edges-between-aligned-words.md)
- [2026-12-05 — Paragraph pause is 1.5 s now that pauses are real](2026-12-05-paragraph-pause-1-5s.md)
- [2026-12-05 — Re-timing a transcript may move its paragraph breaks](2026-12-05-retiming-moves-paragraph-breaks.md)
- [2026-12-05 — The aligner never touches the database](2026-12-05-aligner-never-touches-db.md)
- [2026-12-05 — Word timing runs in its own Python 3.14 venv](2026-12-05-word-timing-own-venv.md)
- [2026-12-05 — Word times come from CTC forced alignment, not from whisper](2026-12-05-forced-aligner-choice.md)
- [2026-12-05 — Other readings are listed on the selected card, where two or more engines agree](2026-12-05-other-readings-on-the-card.md)
- [2026-12-05 — New project offers each speech engine as a choice, with an info dialog giving provenance](2026-12-05-new-project-engine-choices.md)
- [2026-12-05 — Speech engines are machine-wide and installed from the app](2026-12-05-speech-engines-machine-wide.md)
- [2026-12-04 — Studio's server stops when Bram quits](2026-12-04-server-stops-at-quit.md)
- [2026-12-04 — Ask assistant: a header button that shows a message in the assistant's voice](2026-12-04-ask-assistant-in-assistant-voice.md)
- [2026-12-04 — Other readings lists only the selected paragraph's readings](2026-12-04-other-readings-selected-paragraph.md) (superseded)
- [2026-12-04 — Studio runs inside Bram's one window, not in a browser tab](2026-12-04-studio-inside-bram-window.md)
