# Cut edges go between aligned words

Status: decided and adopted 2026-12-05 · revisit if short words between touching joins get clipped often enough to try MFA

**Question:** With every word timed by forced alignment, where does a cut
go?

**Decision:** On a timed source `align.py` no longer re-recognizes the
audio around whisper's times. Between two words:

- **A gap:** the cut takes the quietest 10 ms in it (both bands).
- **Touching words:** it searches from the later of (the first word's
  middle, the next word's start − 0.15 s) to the earlier of (the next
  start + 0.10 s, the next word's middle).

Jon, comparing uncut, old and new by ear: "Nice!"

<details><summary><b>Evidence</b></summary>

- **Check joins** on ioh 0:43 at each step of tuning the window.
- All 9,087 of ioh's edges computed in 2.1 s.
- Known weak case: a short word between two touching joins ("Been", ioh
  2:04) gets edges too close together, because CTC gives a brief extent,
  not the word's real length.
- `328de06`.
</details>

<details><summary><b>Alternatives</b></summary>

- **Window only back 0.15 s from the next start:** cut at "Um"'s own
  onset.
- **Stop at the next word's stored start:** left "Um"'s tail audible.
- **Keep recognize-and-match around whisper's times:** whisper's times
  were up to seconds off; that's what it was compensating for.
</details>

**Revisit when:** short-word clipping shows up often enough to try MFA
as a second pass for word lengths (`2026-12-05-forced-aligner-choice.md`).
