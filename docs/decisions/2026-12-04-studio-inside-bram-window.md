# Studio runs inside Bram's one window, not in a browser tab

Status: decided 2026-12-04 · revisit when Studio needs to run without Bram

**Question:** Where should Studio's editor live: in a browser tab beside
Bram's window, or inside Bram's window?

**Decision:** Inside Bram's window, as the main show. `.bram.json` declares
`launch.appFirst`, so Bram opens with Studio filling the window and its agent
pane hidden until something brings it forward. The repo commits no `ui`
block (`dc4a7e1`). Jon, in the Bram session "unified bram studio": "The
minute you ask people to manage two separate windows, you have lost."

**Evidence:**

- Bram `558d1192` ("A repo can declare its app the main show:
  launch.appFirst") added the option.
- Studio `dc4a7e1` ("Studio opens inside Bram's window: launch.appFirst, no
  committed ui") adopted it.
- The launch trace confirms it took effect:
  `.bram/bram-traces/bram-trace-2026-12-04-5.log`, 2026-12-05T05:16:34Z,
  `op":"launch-state"` with `"appFirst":true,"bramHidden":true`.
- `docs/welcome.md` and `README.md` were rewritten for one window
  (`ebe0e01`).
- Jon's words come from a Bram session, not from this repo's history.

**Alternatives:**

- **A browser tab beside Bram's window.** This was the arrangement until
  2026-12-04. It asks people to manage two windows, which is the problem
  the decision answers.
- **A committed `ui.showTargetApp`.** Bram treats the `ui` block as
  personal, per-machine settings, so committing it would impose one user's
  choice on everyone. `launch.appFirst` is the team-level way to say it.

**Revisit when:** Studio needs to run without Bram (a browser-only user), or
Bram's pane can't host something Studio needs.
