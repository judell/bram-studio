# A decision note's dated update is folded, like its Evidence and Alternatives

Status: decided 2026-12-07 · revisit if Bram's own decision-note format says otherwise

**Question:** When a decision note gets an "Update YYYY-MM-DD" section
(new evidence added later, the decision unchanged), is it shown in the
note's body or folded?

**Decision:** Folded, in a `<details>` block whose summary is the update's
title (`<summary><b>Update YYYY-MM-DD: …</b></summary>`), placed after
Evidence and Alternatives. A reader comes for the question, the decision
and when to revisit it; an update is evidence gathered later, so it folds
for the same reason Evidence does. Jon, committing the aligner note's
update (2026-12-07): "in the forced aligner doc fold the update too".
If the update changes the decision itself, the status line says so, in
the open.

<details>
<summary><b>Evidence</b></summary>

- `8e784c0`: `2026-12-05-forced-aligner-choice.md`, "Update 2026-12-05:
  built", folded at Jon's request.
- `aa3c7b7`: `2026-12-05-paragraph-pause-1-5s.md`, "Update 2026-12-07:
  1.5 s is the built-in default", folded.
- Still unfolded, from `d6e9bca`: the updates in
  `2026-12-05-speech-engines-machine-wide.md` and
  `2026-12-05-other-readings-on-the-card.md`. They're left as written;
  fold them when either note is next touched.
- The format rule this extends is in Bram's conventions
  (`.claude/bram-reference/environment.md` §Decision notes), an installed
  copy Setup refreshes. That rule names only Evidence and Alternatives;
  the general rule belongs upstream in Bram, and this note records the
  project's own practice until it lands there.
</details>

<details>
<summary><b>Alternatives</b></summary>

- **An unfolded update paragraph** (`**Update YYYY-MM-DD: …**` in the
  body), as `d6e9bca` wrote two. Rejected: it pushes the revisit line
  down and puts later evidence ahead of the decision it supports.
</details>

**Revisit when:** Bram's decision-note format adopts or contradicts this.
