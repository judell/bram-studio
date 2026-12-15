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
imports the bundle only on a match. No compile per visit, no network.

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
