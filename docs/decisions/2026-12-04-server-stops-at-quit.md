# Studio's server stops when Bram quits

Status: decided 2026-12-04, **not yet adopted** · revisit when something needs Studio's server while Bram is closed

**Question:** Studio now runs inside Bram's window (see
[Studio runs inside Bram's one window](2026-12-04-studio-inside-bram-window.md)).
Should Studio's server (`serve_media.py`, started by `start.sh`) keep
outliving Bram?

**Decision:** Stop it when Bram quits, through Bram's `launch.stopAtQuit`.
Jon, approving the `start.sh` header in `d8c9238` (dictated; "RAM" is Bram):
"I think it should stop, so I think we will need that option on RAM."

**Not adopted yet.** Bram has the option (`119c96ef`, "A repo can have its
stop command run when Bram quits: launch.stopAtQuit"), but Studio's
`.bram.json` doesn't set it. Studio's part is `"stopAtQuit": true` under
`launch`, beside the existing `"stop": "./start.sh --stop"`, plus a new
`start.sh` header, which still says the server outlives Bram.

**Evidence:**

- Before `119c96ef`, Bram ran `launch.stop` only when the user turned off
  the launch switch. Its shutdown didn't stop what `launch.run` had started.
- `.bram/bram-traces/launch-run.log`: one server, PID 62702, started
  Tue Dec 1 19:30, was found "already running" at 15 launches through
  2026-12-04. Every quit in between left it up.

**Alternatives:**

- **Keep the server running after Bram quits.** Jon chose this first that
  evening, then reversed it when he approved the commit. The reason for it
  was a browser tab that kept working after Bram quit. With Studio inside
  Bram's window, that tab is gone.

**Revisit when:** something needs Studio's server while Bram is closed: a
browser-only user, or a long render or export that should outlast Bram.
`./start.sh --stop` already refuses while a narration, render or export is
running. Whether Bram's quit waits for that refusal is untested.
