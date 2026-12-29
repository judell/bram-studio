# The `declare` branch: main's pages, delivered by Declare

The branch's claim (Jon, 2026-12-14): a faithful replica of `main`, with every
perf-enhancing opportunity Declare offers taken and tested. This file holds
the evidence: what each Declare page measures beside main's figure for the
same action, the scenario that produced each number, the opportunities taken,
and the runtime bugs met on the way. Each program's checks live beside it
(`declare/tests/`, `declare/final/tests/`); the Worklist drafts' Handoff
sections (`.bram/worklist-drafts/declare-*.md`, kept in
`.bram/worklist-history/` after a commit) carry the fuller record.

## The pages

| page | program | the XMLUI page it replicates | serves at |
|---|---|---|---|
| Listen | `declare/app.declare` + `declare/shell.declare` | the Podcast page's playback, with Studio's header and tabs (`Main.xmlui`) | `/declare/` |
| Final transcript | `declare/final/app.declare` + `declare/shell.declare` | `components/FinalTranscript.xmlui`, `NoteDialog.xmlui`, `AskAgent.xmlui`, `FindBar.xmlui` | `/declare/final/`, the nav's **Final transcript** tab |

Both pages import a precompiled bundle (`declare/dist/`, built by
`node declare/build.mjs`) whose first line names the sha256 of every source
file the build read; a page checks that against the sources it fetches and
imports the bundle only on a match. No compile per visit, no network. The
bundles in git are built from **Declare `v0.9.0`** (upstream `d053d3099`,
2026-12-27, "themes that are classes, motion you can take hold of, and apps
for the Mac"), read through the fork `~/declarelang`'s `studio-fixes` at
`ed1442e0a`, whose compiler, runtime and library are the tag's
(`upgrade-declare-to-v0.9.0`, 2026-12-29: the four programs migrated to
`@theme` and the role-named tokens, one theme with `appearance` in place of
`SanFranciscoDark`, `Style` classes for the Find marks, `visible` on the
dialogs, and the Final pictures re-blessed for v0.9.0's control sizing). The
pin before it was upstream `main` at `eb2b3c58` (2026-12-22, the derived
artifacts after `bfd8d9fd` "Update aria-owns reading order when a view's
children change", PR #48, the fork's last fix, landed upstream;
`repin-studio-to-eb2b3c5`), and before that `c0569818` (2026-12-19, the derived artifacts after two commits on upstream
issue #47, reported by Jon, "Two programs fail as they open since `4880fa5e`":
`fcc9ec99` "Rows share nothing: every row binds its own rules", which turns
row sharing off in every build, and `92551068` "Every view binds its own
rules, and building them costs less than sharing did", which removes row
sharing from the engine; `repin-declare-after-47`).
Nothing fork-only remains in them. Every fix Studio once took from the fork
`~/declarelang` is upstream: `33d220f0`'s first-fill fix, `3d8cf5b8`'s "a
layout gives a value back only to its own child", the fix for a landed row's
chips drawn on top of one another after a long jump (`declare-pin-3d8cf5b8`,
2026-12-14), and `43441ff3`'s "a row's plans are keyed by each view's slot,
not its template", the fix for sibling views made from one template in a
replicated row all showing the first one's value, met by Studio in a row of
buttons (`declare-pin-af28d809`, 2026-12-15), all by PR #44 at `6f91ddd4`;
then `5de9cfc8`'s "Reset media readiness when the source changes", clearing
`loaded` on the HTML element path as well as the in-memory path so
identical-duration clip reloads re-arm playback (`judell/declarelang#1`,
`declare-pin-5de9cfc8`, 2026-12-15), and `Table.showRow` finding its row in a
virtualized list, both by PR #46 (`5bfdac49`). Between those pins the bundles
were rebuilt once from the fork's rebased `studio-fixes` at `7a74f77f`
(`8c955fa`, 2026-12-18), which re-blessed the Final suite's pictures for the
new engine's drawing of the ⓘ icon and the note dialog's scrim. A rebuild
needs a Declare checkout at the pinned commit (`DECLARE_HOME`, default
`../declarelang` beside the repo); the checked-in Final suite fails on the
pin before `3d8cf5b8` (every built row's chips must have distinct frames,
`8dd3ccb`). On `v0.9.0` (2026-12-29), as on `eb2b3c58` and `c0569818` before it:
`node declare/build.test.mjs` passes; the Workspace suite (123 assertions),
the Final suite (92, pictures matching the blessed baselines) and the listen
suite (67) are clean through `declare-verify` from that checkout.

## Measurements

How: `cd ~/declarelang && npx declare-profile <program> --native --scenario
<tests/profile.mjs> --fixtures <tests/fixtures>`, the scenario driving the
program with real input against recorded responses from the Volts project
(160 turns, 69 notes, 64 provisional). `--native` runs the rules as shipped.
Main's figures are the ones the repo's traces recorded, cited where they exist;
the XMLUI header was never profiled. Figures moved about ±25% between runs on a
machine shared with other checks (2026-12-14, 14:50–15:10 and 14:27).

### Final transcript

| action | Declare | main (XMLUI) |
|---|---|---|
| first paint with content | 372–472 ms from the page's HTML; 396 ms virtualized (19:1x) | — |
| the turns arriving: 160 rows | 1.8–2.5 s, one turn, every turn built (about 16,000 word chips); **702 ms virtualized** (19:1x, on the fork at `1d983835`: 9,508 views built, of which the Table's replication of `:turns[]` ran ten times as the window settled, 538 ms) | the XMLUI also mounted every turn before `transcript-lists-own-their-scroll` |
| the notes arriving, which is what an Accept's refetch costs the page | 110–130 ms; 31 ms virtualized | 4.6 s of script time per Accept at 26 notes (`xs-trace 20261211T065605`); 8,000 components re-rendered eight times per Accept before 789760f |
| a provisional step (the click; the landing is a scroll) | 2–3 ms | — |
| a Find step after the typing pause: counts, marks, landing | 51–62 ms | — |
| opening the note dialog | 17 ms | — |
| Accept, the write's own turn | 3–8 ms | — |

What still re-runs for nothing: each chip's `fill`, `noted`,
`accessibilityLabel`, `m` and `prov` (about 16,000 each per notes arrival,
about 250 ms in all), because every row's `items` re-derives when a note's
`placed` changes. A memo returning the same records measured no better and
was dropped. The rows virtualize since the fork fixed bug 1 (2026-12-14,
19:1x): the turns' arrival went from 1.8–2.5 s to 702 ms and the notes'
from 110–130 ms to 31 ms, about a third of the earlier figures rather than the
eighth estimated, because the Table replicated its rows ten times inside the
one arrival while the virtualizer's window settled (538 of the 702 ms). The
fork session expects a window sized once before the rows are built to bring
the arrival under half a second; that is the next figure to take.

### Listen, with the shell

Scenario: boot, open the project picker, choose the other project.

| action | Declare | main (XMLUI) |
|---|---|---|
| first paint with content | 192 ms from the page's HTML, Declare's runtime load included | — |
| main thread busy over the 2.95 s recording | 358 ms, of it Declare 147 ms (rules and handlers 2.6 ms), paint 6.3 ms | — |
| the `/projects` turn | 5.0 ms (answered in 16 ms from a file) | — |
| the words and speakers turn | 5.9 ms | — |
| the picker press, the menu's rows built then | 17.7 ms | — |
| the pick's click turn | 3.1 ms, the POST sent 13 ms later | — |

199 turns, 2,078 rule runs; three rules under a millisecond each re-ran for
nothing. 37 views built but hidden (the toast's 8, icon slots, the tab rules).

### The interactions, in three setups

Why the Declare page feels far faster than the arrival figures say (Jon,
2026-12-14: "subjectively the difference is huge, the XMLUI version now feels
almost unusable by comparison, and 702 → 407 ms on arrival doesn't tell that
story"): each interaction measured in the XMLUI page, in Declare with every
chip live, and in Declare virtualized, all on the Volts project (160 turns,
15,900 words, 69 notes) and the fork at `33d220f0` (Studio has since moved
to `3d8cf5b8`, whose fix changes where chips land, not what they cost, then
to `af28d809`, whose fix keys row plans by slot, then to `5de9cfc8`,
which resets `Media.loaded` across source changes, on 2026-12-19 to
upstream `c0569818`, after issue #47's two commits, where row sharing is
gone and every row binds its own rules, and on 2026-12-22 to upstream
`eb2b3c58`, after PR #48's reading-order fix, and on 2026-12-29 to Declare
`v0.9.0`, the programs migrated to it).

How. Declare: `declare/final/tests/interactions.mjs` under `declare-verify
--assert` with the page's fixtures, each action in its own `drive.profile`,
`--native`; "unvirtualized" is a scratch copy of `declare/` with
`virtualize = false` on the `TurnRow` (the checked-in program virtualizes).
The listen page's playback: `declare/tests/ticks.mjs`, the words from the
live server, `app.head` written 180 times at 1/60 s as `advance()` writes
it. XMLUI: the live page in headless Chrome for Testing at 1280 × 800
(`puppeteer-core`), each action's cost read as the main thread's long tasks
(`PerformanceObserver`, `longtask`) from the action until the thread had
been quiet 800 ms, with `Performance.getMetrics` deltas beside them; no
sampling, since the sampler slowed the page about four times and the
minified bundle names nothing. Declare's figure is Declare's own time in the
action's turn; XMLUI's is the long-task sum. Both are the time the page could
not answer a person. Measured 2026-12-14, 20:3x–21:1x; the machine was
otherwise quiet.

| action | XMLUI | Declare, every chip live | Declare, virtualized |
|---|---|---|---|
| arrival | first words at 2.8 s after navigation, the main thread busy until 6.6 s (6.0 s in 12 long tasks) | 1.8–2.5 s, one turn (above) | 407 ms, the page quiet at about 1 s |
| select a word (a click) | 174 ms: one long task of 129 ms, the selection visible after 182 ms | 88 ms Declare + 34 ms paint: 16,399 rule runs, `WordChip.picked` ×15,900 | 12.6 ms + 7 ms paint: 1,916 runs, `WordChip.picked` ×1,701 |
| Shift-extend | 3 ms once, 115 ms once (the browser's selection grew; whether the page re-reported it is unverified) | 74 ms: 16,080 runs | 2.3 ms: 1,117 runs |
| a word in another turn | 126 ms, one long task | 62 ms: 16,280 runs | 6.5 ms: 1,322 runs |
| open a note | 50 ms (104 ms right after an add) | 35 ms the turn; 667 ms over the dialog's 113 motion turns, each repainting the chips beneath the scrim | 9.7 ms the turn; 63 ms over the same 113 turns |
| a note added (the agent's `POST /notes/add`; the page refetches once) | **30–38 s** before `xmlui-final-notes-no-storm`: 44 long tasks of about a second each; **1.3 s** after it, in 3 tasks (one of a second) | 50 ms: `Dataset.contents` ×160, every row's items re-derived | 3.0 ms: 28 runs |
| edit and save | **10 s** before: 12–13 long tasks; **1.4 s** after, visible at 2.0 s | 514 ms over 54 turns | 32 ms over 54 turns |
| delete | **8–70 s** before: 10–57 long tasks; **1.3 s** after, in 3 tasks, the dialog gone at 1.4 s | 957 ms over 164 turns, the dialog's motion again | 74 ms over 164 turns |
| a selection after those storms | 172 ms, as before them | — | — |
| a provisional step | 930 ms: 5 long tasks, 2,837 DOM nodes added | 74 ms: 811 runs, the rows already built | 33 ms: 4,144 runs, 470 views built for the landed rows |
| playback, 3 s (the Workspace's card Play there; the listen page's ticks here) | 70 ms in one long task while playing, 120 ms in two on Pause | — | 489 ms over 360 turns of 1/60 s ticks, half of them the shell's hidden progress bar's sweep |
| playback, a tick crossing a word | not separable | — | 10.8 ms on the listen page: `TextLabel.$style` ×1,305 re-ran for nothing, `WordChip.on` ×1,313 |
| playback, a tick inside a word | not separable | — | 1.0 ms median |
| the page left alone, 5 s | no long tasks | — | — |

What the numbers say. Once the XMLUI page has settled, Declare's actions
cost a tenth to a thirtieth of XMLUI's (174 → 13, 126 → 7, 50 → 10,
930 → 33 ms). The "unusable" feel is the first 6.6 s: XMLUI's arrival pins
the main thread in a dozen long tasks, and a selection clicked 2.5 s after
the page opened, while that work still ran, took 4.8–7.4 s to return in the
first runs; Declare's page is quiet at one second. Virtualization's share:
each chip's `picked` runs once per live chip per selection, so every chip
live costs 7× the virtualized figure on a selection (16,399 runs against
1,916), and the dialog's motion ten times (the scrim repaints what is
beneath it). The listen page's paragraphs virtualize too, so 1,313 of
15,900 chips are live under playback; the word-crossing tick's cost is
`TextLabel.$style` on every live label, none of them changing.

The notes. On the XMLUI page a note's arrival was the one thing that was
unusable: after `POST /notes/add` the page refetched `/notes` once and then
the main thread ran 44–62 tasks of about a second each, 38–104 s; after an
edit's save 12–13, 10 s; after a delete 10–57, 8–70 s (Jon, 2026-12-14:
"delete note should not reload page"). XMLUI's own trace (`xmlui:xsVerbose`
in localStorage, `window._xsLogs`, read headless) named the driver: not
render passes (the trace logged eight of `FinalTranscript` per delete, each
about 300 ms) but the `ChangeListener` handlers that rebuild the provisional
stepper's rows, `refreshProvRows()`, which ran until XMLUI's **30 s handler
timeout**, three times per delete. `buildProvRows()` binary-searched the 160
turns for each of 69 notes, reading `turns[m].w0` and `turns[k].wl` through
XMLUI's state proxies in its interpreter, and the interpreter's slices of
that run were the one-second tasks. `xmlui-final-notes-no-storm` moved the
lookup into `index.html` as `studioProvRows` (the turns' bounds read once
per transcript, then plain numbers), beside the Find helpers that were
moved there for the same reason. After it: an add 1.3 s, an edit 1.4 s, a
delete 1.3 s, each three long tasks of which one is about a second (measured
below), no timeouts; a selection afterwards 177 ms and an existing note's dialog
84 ms. A first attempt that applied the dialog's writes locally and
memoized each row's items changed nothing and was reverted: the cost was
never in the rows. The measurements used a throwaway provisional note on
turn 0's words 3–5, added by the API as the agent adds one, edited and
deleted through the dialog; it is gone. Declare's page takes the same
arrival in 3 ms virtualized, 50 ms with every chip live.

A trace and CDP CPU profile (`xmlui-final-note-render-pass`, 2026-12-15, same
throwaway note) show why a per-row `rowWords(t)` memo cannot reach the
remaining 1.1–1.3 s (`[156, 743, 145, 139]` ms on add, `[165, 765, 159]` on
edit, `[167, 978, 147]` on delete without `xsVerbose`):

- `rowWords(t)` only runs for the ~25 mounted rows in the virtualized `List`,
  not all 160 (`studioFindPlan` ran 25 times in `0.2 ms` and
  `studioFindWordMarks` 25 times in `< 0.1 ms`).
- The ~740–980 ms middle task is two steps in sequence, neither in `rowWords`:
  `FinalTranscript`'s `notesDs.value` render pass (`231 ms` on add, `260 ms` on
  delete in `xsVerbose`), followed by `<ChangeListener listenTo="{notesDs.value}">`
  calling `refreshProvRows()` (`752.6 ms` handler duration on add, `799.4 ms` on
  delete, while `studioProvRows` itself took `0.1 ms`). Inside XMLUI's async
  handler interpreter (`vendor/xmlui-standalone.umd.js`), evaluating
  `(ft.value && ft.value.turns) || []` in `buildProvRows()` triggers `p2` (`e`
  at `170:1099665`, its recursive `async` promise-unwrapper via `h2` on
  `&&`/`||`), which `await`s every property of all 160 turns and ~15,900 word
  objects through `uAt` copy-on-write proxies twice (`527.5 ms` inclusive /
  `398.3 ms` self in the add CPU profile, plus `(program)` microtask-queue
  time `378.7 ms` and `Proxy` traps `get`/`ownKeys`/`getOwnPropertyDescriptor`
  `120.2 ms`).
- The `~150–230 ms` per render pass (`585 ms` inclusive across add's four
  passes: refetch start, `notesDs` arrival, `provRows` update, and overflow
  state) is XMLUI's React reconciliation (`bC` deep-compare `113.7 ms`,
  `useMemo` `187 ms`). A Playwright A/B check injecting a per-row `rowWords`
  memo into `FinalTranscript.xmlui` left all three operations unchanged (add
  `[172, 769, 148, 155]` = `1244 ms`, edit `1064 ms`, delete `1102 ms`), and
  still changed nothing even when the `p2` walk on `ft.value` was bypassed
  (`[157, 229, 152, 140]` = `678 ms` without memo vs `[162, 232, 155, 141]` =
  `690 ms` with memo), because `Items` (`MPe`) is not `React.memo`'d and
  `FinalTranscript` passes a fresh `renderChild` closure each pass.
  `FinalTranscript.xmlui` was therefore left unmodified.

Playback is not where the pages differ: the Workspace's player (the Final
transcript page has none on either side, 2026-11-14: "don't need video on
this page") cost one 70 ms long task in three seconds of play and 120 ms on
Pause, while the listen page's 60 Hz ticks cost 489 ms in three seconds,
half of that the shell's hidden progress bar sweeping. Reports: the
session's scratchpad `interactions/out/`; the scenarios reproduce the
Declare side, and `interactions/xmlui-notes-playback.mjs` there the XMLUI
side.

## Opportunities taken

- **Precompiled bundles** checked by a hash over every source file, so a
  checkout runs with no compile and no network, and never runs a stale build.
- **The edit played, not rendered** (the listen page): the kept pieces from
  `GET /transcripts/cuts`, the program's own frame playhead seeking past each
  cut; no per-paragraph render, no round trip.
- **Find as data**: the counts and marks `studioFindPlan` and
  `studioFindWordMarks` computed over the DOM are computed over the records,
  once per change of needle; no DOM helpers.
- **A row's notes by binary search** over the placed notes, once per row, not a
  scan of every note per word per callback.
- **The stepper's rows derived**, not rebuilt by change listeners.
- **One `/projects` fetch per page**, the shell's, which the program reads.
- **One shell class built once**, its tabs plain links (no handler, no router),
  every label derived.
- **Every turn built once**; an Accept repaints only the chips whose record
  changed, and no interpreter runs between a click and its effect.

## Tests kept with the programs

- `declare/tests/assert.mjs`: the listen page and the shell, 12 steps, 45
  assertions; `profile.mjs` the scenario; `fixtures/` the recorded responses.
- `declare/final/tests/assert.mjs`: every control of the Final transcript in
  the XMLUI's order, 74 steps, 91 assertions, checking each write's body with
  `expect.request`; `deeper.mjs`: scrolling end to end by wheel and by
  scrollbar, a resize, every control named, Tab order; `states.mjs` with five
  blessed baselines; `profile.mjs`; `fixtures/`.
- `declare/build.test.mjs`: the bundle's stamp against a scratch program with
  an include, and each page's stamp parser.

Run with `cd ~/declarelang && npx declare-verify <program> --assert <script>
--fixtures <dir>` (the Final transcript needs `--boot-budget=40000`). The
tests never reach Studio's live server: with no page setting
`window.STUDIO_API`, the programs read the fixtures directory instead.

## Not reproduced from main, by decision

- The Final transcript keeps no player: the XMLUI page has none
  (2026-11-14, "don't need video on this page").
- A single click selects a word (the keyboard's way in); the XMLUI selected
  only by drag or double-click. Shift-click extends, drag still works.
- The pencil's `back=` returns to `/declare/final/`, since that page is the
  Final transcript now.
- New project still opens the XMLUI dialog at `/`.

## Declare 0.8.0 runtime bugs met

All on Jon's fork at `~/declarelang`, and all **fixed there on 2026-12-14**, one
commit per fix on its `main` after `49c801d7` (upstream v0.8.0 plus the Flow
Toolkit): `c1098d45` (bug 2), `a0156c37` (bug 3), `ace1bf5b` (bug 1, in two
sites, and an older `Table.showRow` fault on virtualized tables found on the
way: a row kept off-screen was asked to `scrollIntoView`, a no-op, and an
unbuilt row's place was guessed as `i × the first row's height`), `52e88227`
(the include limitation below), then `1d983835`, the derived artifacts, which
is the commit Studio's bundles are built from and the tree its suites ran
green on with `virtualize = true`. Upstream has none of them; the report back
is Jon's. The repros were written under
`~/declarelang/declare-cache/tmp/agent/cr/`, which Declare's tools clear after
a week, so the minimal pair for each is kept here. Run one with
`cd ~/declarelang && npx declare-verify <file.declare> --assert <script.mjs>`.
Bug 1's second site and the `showRow` fault needed Studio's own page to show
(a per-row derived `Dataset` replicated into chips of two classes); the fork's
`test/virtual-recycle-browser.test.mjs` now carries a reduced case of each.

### 1. A virtualized row holding replicated children throws on a long jump

A `Table` of 160 rows, each replicating 120 chips over `:wl[]`, with
`virtualize = true`; wheeling 1600 px at a time to the end throws
`TypeError: Cannot read properties of undefined (reading 'slots')` at `cellOf`
(`runtime/dist/engine/values.js:151`) ← `copy` ← `follow` (`plans.js:280`) ←
`bindRules` (`rules.js:98`): a recycled row follows a shared plan whose leader
is gone. The same with a plain scrolling `View`, without `identityKey`, and
with chip records carrying no `id`; not with 300 px steps, not with one Text
per row, not without `virtualize`. `Table.showRow` far away makes the same
jump, which the stepper and Find do, so the Final transcript builds every
turn. Hand windowing with `exists` scrolled but looped a settle; words as
views inside rich text took 1.2 s to first paint and hung on `showRow`.

Fixed in the fork, and the rows virtualize since. Its sequel showed on
2026-12-14 once they did: after a long jump a landed row's chips were all
drawn at the row's origin, the row kept its old height, and one chip stayed
where a word of the row's previous occupant had been (Jon's screenshots; the
suite's layout note "264 control(s) another view takes the presses of").
Cause, per the fork session: a long jump discards chips and reuses their
handles for new chips, often in other rows, and each WrappingLayout's place
pass gave a discarded chip's old position back to whatever chip now held
the handle, 1,254 such writes after one stepper press. Fixed in `3d8cf5b8`
(`runtime/src/engine/place-pass.ts`: a forgotten child's saved values are
dropped, and a position goes back only to a current child); the Final suite
asserts every built row's chips have distinct frames after each stepper
press (`8dd3ccb`).

`vA.declare`:

```
schema W [ id: number, w: string ]
schema T [ i: number, wl[]: W ]
class Chip extends Control [ height = 22, padding = [0, 1, 0, 1],
    wid: number = { :id ?? -1 },
    fill = { app.sel == classroot.wid ? 0xDDEEFF : null },
    press() { app.sel = classroot.wid },
    TextLabel [ fontSize = 14, text = :w ]
    ]
class Row extends TableRow [ width = 100%, padding = [0, 0, 16, 0],
    turnI: number = { :i ?? -1 },
    layout: SimpleLayout [ axis = x, spacing = 16, align = start ],
    Text [ width = 70, text = { "" + classroot.turnI } ],
    flow: View [ flexes = true, layout: WrappingLayout [ spacing = 4, rowSpacing = 4 ],
        Chip [ datapath = :wl[] ] ]
    ]
App [ width = 1000, height = 600,
    sel: number = -1,
    d: Dataset [ schema = [ turns[]: T ], contents = { app.make() } ],
    make() -> object {
        const turns = []
        let id = 1
        for (let i = 0; i < 160; i++) { const wl = []; for (let k = 0; k < 120; k++) wl.push({ id: id++, w: "word" + k }); turns.push({ i: i, wl: wl }) }
        return { turns: turns }
        },
    list: Table [ width = 100%, flexes = true, selects = "none", accessibilityLabel = "Turns", datapath = { app.d.value },
        Row [ datapath = :turns[], identityKey = :i, virtualize = true ] ],
    layout: SimpleLayout [ axis = y ]
    ]
```

`tscroll.mjs`:

```js
export default async ({ drive, expect, page }) => {
  await drive.settleData();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 80)));
  let i = 0;
  for (; i < 40 && (await drive.read("app.list.lastVisibleRow")) < 159; i++) await drive.wheel("app.list", 1600);
  console.log("wheels", i, "last", await drive.read("app.list.lastVisibleRow"), "errors", errs.length, errs.slice(0, 2).join(" | "));
};
```

### 2. A method naming `Keyboard.isDown` beside `classroot` or `parent` gets them as null

Chip `a` (`press() { app.hit(classroot.wid) }`) works; chip `b`
(`press() { app.hit(classroot.wid, Keyboard.isDown("ShiftLeft")) }`) throws
`Cannot read properties of null (reading 'wid')`; the same with `parent`.
`usesOf` in `runtime/src/engine/objects.ts` reads the compiled function's
parameter list from its text. The Final transcript keeps its Shift test in
`app.shiftHeld()`.

`app2.declare`:

```
schema W [ id: number, w: string ]
schema T [ i: number, wl[]: W ]
class Chip [ height = 22,
    wid: number = { :id ?? -1 },
    turnI: number = { provided("turnI") },
    layout: SimpleLayout [ axis = x, spacing = 3 ],
    a: Control [ height = 22, press() { app.hit(classroot.wid) }, TextLabel [ text = :w ] ],
    b: Control [ height = 22, press() { app.hit(classroot.wid, Keyboard.isDown("ShiftLeft")) }, TextLabel [ text = "k" ] ],
    c: Control [ height = 22, press() { app.hit(classroot.turnI * 10 + classroot.wid) }, TextLabel [ text = "t" ] ]
    ]
class Row extends TableRow [ width = 100%,
    turnI: number = { :i ?? -1 },
    flow: View [ width = 100%, layout: WrappingLayout [ spacing = 4 ],
        Chip [ datapath = :wl[] ] ]
    ]
App [ width = 400, height = 300,
    got: number = -1,
    hit(n: number, s?: boolean) { got = n + ((s ?? false) ? 1000 : 0) },
    d: Dataset [ schema = [ turns[]: T ] ] { { "turns": [ { "i": 0, "wl": [ { "id": 1, "w": "one" }, { "id": 2, "w": "two" } ] }, { "i": 1, "wl": [ { "id": 3, "w": "three" } ] } ] } },
    list: Table [ x = 10, y = 10, width = 380, height = 200, selects = "none", datapath = { app.d.value },
        Row [ datapath = :turns[], virtualize = true ] ]
    ]
```

`t2.mjs`:

```js
export default async ({ drive, expect, page }) => {
  const r = async (p) => { try { await drive.click(p); return await drive.read("app.got"); } catch (e) { return "ERR " + e.message.slice(0, 160); } };
  console.log("a (classroot):", await r("app.list.0.flow.0.a"));
  console.log("b (Keyboard):", await r("app.list.0.flow.0.b"));
  console.log("c (provided turnI):", await r("app.list.1.flow.0.c"));
};
```

### 3. The production build splits a compiled expression at `==(`

`declarec`'s `buildProduction` emits every expression as a reference into a
compiled table, except an expression of the shape `a == (b ? c : d)` or
`a == (b ?? c)`: that one is split at `==(` and the part after it is kept as
raw text in the bundle (`"src":"this.$root.list[0]?.n??-2)?…"`), which the
runtime then tries to parse as source and refuses with
`[Declare E37707E] …, label, is not a valid expression — Unexpected token ')'`.
The dev path (`declare-verify`, `declare-look` on the file) never sees it, so
it reached Bram's pane first (2026-12-14). With the parenthesised group on the
left (`(b ?? c) == a`) the build is whole. The Final transcript avoids the
shape; the scan that found it: `grep -o '"src":"[^"\\]*' dist/*.js | grep -v
'\\u0000'` should print nothing.

`app.declare` (build it with `node declare/build.mjs`'s `buildProgram`, or
`declarec`; the bundle shows the raw `src`):

```
declareVersion [ "0.8.0" ]
schema V [ n: number ]
App [ width = 400, height = 200, layout: SimpleLayout [ axis = y ],
    list: V[] = { [ { n: 1 }, { n: 2 } ] },
    n: number = 1,
    name: string = "v1",
    Button [ label = { app.name + (app.n == (app.list[0]?.n ?? -2) ? " (newest)" : "") } ],
    Text [ text = "booted" ]
    ]
```

### Also: the Pages-site compiler can't resolve `include` across origins

Booting a program's source from `davidtemkin.github.io/declarelang` resolves
its includes against that distro, not the main file's address, so
`/declare/?source` fails with `cannot find include "shell.declare"
[DECLARE5002]`. Fixed on the fork (`52e88227`: `browser/compiler-client.js`
`originDirFor` returned `""` for a program outside the distro). Studio no
longer takes that path at all: since `16289c8` its pages are bundle-only, with
no compiler in the browser, and a build behind its source is a build error the
page names.

## Still to look at, by a person

The pages against the live server; the doorway with Bram present (Annotate,
Annotate N, Refine, Ask assistant); Compare's rendered list; the project
picker opening another project (it restarts Studio's server); whether
`Table.showRow` lands a long turn's top exactly now that the rows virtualize
(the suite checks the row is in view, not where its top sits); the feel of the picker
giving way beside Bram's pane; the playhead's 0.3 s threshold at a cut
boundary on the listen page, which needs one deleted word on Volts.
