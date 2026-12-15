# The `declare` branch: what Declare shadows, and what is left

An accounting written on 2026-12-14 from the sources as they stand that day, branch `declare`, head `16289c8`. It says which XMLUI features the Declare path replicates now, where it departs by decision, what is left to XMLUI in the order proposed, what the fork gates, and how the bundles are built beside Cognitive Tours'. The measurements and the minimal repros of the fork's bugs stay in `docs/declare-perf.md`; this page does not repeat them.

The Declare pages are reached from the nav of `Main.xmlui` (the **Final transcript** and **Listen** tabs, `Main.xmlui` lines 760-790). The XMLUI pages stay where they were, by address, until each is retired.

## 1. Shadowed now

One row per feature, the XMLUI source beside the Declare source. The Final transcript is the page behind the nav's **Final transcript** tab (`declare-final-feature-flag`); Listen has no XMLUI counterpart.

| Feature | XMLUI source | Declare source |
|---|---|---|
| Header: title, project picker that opens the chosen project, Ask assistant with its clipboard fallback and log, New project (opens the XMLUI dialog at `/`), Settings icon | `Main.xmlui` `AppHeader` (from line 712) | `declare/shell.declare` (`Shell`, `ShellCog`; header comment) |
| Tab row: the podcast and screencast tab sets, Final audio when every source is an .mp3 | `Main.xmlui` `NavPanel` (from line 745) | `declare/shell.declare` (`ShellTab`, `Shell`) |
| Final transcript: Make and Remake with progress and Stop | `components/FinalTranscript.xmlui` | `declare/final/app.declare` |
| Final transcript: the version picker, Download, Delete with confirmation | `components/FinalTranscript.xmlui` | `declare/final/app.declare` |
| Final transcript: Batch, its chips kept in localStorage | `components/FinalTranscript.xmlui` | `declare/final/app.declare` (`BatchChip`, `studio.batch:` key) |
| Final transcript: the Provisional stepper | `components/FinalTranscript.xmlui` | `declare/final/app.declare` |
| Final transcript: Find with counts and landing | `components/FinalTranscript.xmlui`, `components/FindBar.xmlui` | `declare/final/app.declare` (`FindBar`, `findCounts`, `findAt`) |
| Final transcript: the samples line and the (?) hint | `components/FinalTranscript.xmlui` | `declare/final/app.declare` |
| Final transcript: Compare | `components/FinalTranscript.xmlui` | `declare/final/app.declare` (`ChangeRow`) |
| Final transcript: three-column turns (time and pencil, speaker, words), word selection by click, Shift-click and drag | `components/FinalTranscript.xmlui` | `declare/final/app.declare` (`TurnRow`, `WordChip`) |
| Final transcript: Annotate and Annotate N through Bram's doorway | `components/FinalTranscript.xmlui`, `components/AskAgent.xmlui` | `declare/final/app.declare` (`AskAgent`) |
| Final transcript: the note dialog with Edit, Refine, Accept, Delete and Close | `components/NoteDialog.xmlui` | `declare/final/app.declare` |
| Final transcript: the pencil back to the Workspace; the logs the XMLUI page sends | `components/FinalTranscript.xmlui` | `declare/final/app.declare` |
| Listen: plays the open podcast by its words, the edit's cuts skipped by the player; reachable by address only once the tab goes | none | `declare/app.declare` (with `declare/shell.declare`) |
| Workspace: the source picker, Transcribe with progress, the clip player following the selected paragraph, second opinions, Undo and Redo, the Cuts list; the paragraph cards (select, edit and save on blur, caret seek, Play and the deferred play after an edit, Replace everywhere, tics, other readings); Find; the pencil's `?para=&back=` arrival (`declare-workspace-core`, 2026-12-15, `6f1c9e5`) | `components/Podcast.xmlui` (`view="Edit text"`) | `declare/workspace/app.declare` (`ParaRow`, `ReadingRow`, `CutRow`, `FindBar`) |
| Workspace: Samples mode, the paragraphs as word chips, a stretch given to a speaker, the stretches listed with Play, Clear and the check's flags, the About samples dialog (`declare-workspace-samples-and-raw`, 2026-12-15) | `components/Podcast.xmlui` (`tagMode`) | `declare/workspace/app.declare` (`WordChip`, `SampleRow`, `FlagRow`, `MiniPlayer`) |
| Raw transcript: whisper's segments with their times, the original recording played from a clicked time, the playing segment tinted, Find, the Workspace's paragraph tinted on arrival and carried back as its place (`declare-workspace-samples-and-raw`, 2026-12-15) | `components/Podcast.xmlui` (`view="Transcript"`), `Main.xmlui` `/raw` | `declare/workspace/app.declare` (`?view=raw`, `SegmentRow`) |

Each program has its checks beside it (`declare/tests/`, `declare/final/tests/`), listed in `docs/declare-perf.md` under "Tests kept with the programs".

## 2. Divergences by decision

From `docs/declare-perf.md` ("Not reproduced from main, by decision") and the headers of the programs:

- **A single click selects a word.** The XMLUI selected only by drag or double-click; Shift-click extends, drag still works.
- **The pencil returns to `/declare/final/`,** since that page is the Final transcript now (`docs/declare-perf.md`).
- **No player on the Final transcript:** the XMLUI page has none (2026-11-14, "don't need video on this page").
- **New project stays XMLUI:** the shell links it to `/`, where its dialog lives (`declare/shell.declare`, header comment).
- **The note dialog's Close button and a 1.5 leading** in the Markdown: a Close was added on Jon's request (2026-12-14, "edit dialog needs cancel"), and 1.5 matches the XMLUI page where RichText's default is 1 (`declare/final/app.declare`, near `lineHeight = 1.5`).
- **A sample stretch is picked by a click and a Shift-click** (or a double-click for one word), and a drag across the chips extends it while it stays over them; the XMLUI page reads the browser's text selection over its word items. **A Find hit on the Workspace and Raw transcript pages is coloured text,** not XMLUI's background mark: a Declare run style has no background (2026-12-15, `declare/workspace/app.declare` header).
- **The Raw transcript is the Workspace program at `?view=raw`,** one bundle for both, as `Podcast.xmlui` serves both views from one component; the shell's tab and `Main.xmlui`'s link route by the same `workspace` setting as the Workspace tab.
- **Turn rows virtualize** since the fork's fix to bug 1 (section 4): `declare/final/app.declare` sets `virtualize = true` on `TurnRow`, and its suite checks that fewer rows are built than there are turns. Before the fix every turn was built.

## 3. Left to XMLUI, in the order proposed

Each slice is shaped like the first: its own `.declare` program, tests under its folder, the shell worn, and a Settings switch beside the Final transcript's.

| # | Slice | XMLUI source | Size | Gate |
|---|---|---|---|---|
| 1 | **Final video**: small, read-mostly, the player's cueing from the Workspace place. A one-day slice and the first second switch. | `components/FinalVideo.xmlui`, `Main.xmlui` `<Page url="/final-video">` (line 1385) | 246 lines | none beyond the include gate below |
| 2 | **Manage**: forms and a confirmation dialog, no media. | `Main.xmlui` `<Page url="/manage">` (lines 850-1094) | 245 lines | none beyond the include gate |
| 3 | **Settings**: the six groups; the Declare switches then live on a Declare page. | `components/Settings.xmlui`, `components/SpeechEngines.xmlui`, `Main.xmlui` `<Page url="/settings">` (line 1420) | 382 + 58 lines, and the page | none beyond the include gate |
| 4 | **The Workspace** and the Raw transcript: done, 2026-12-15, in two items (`declare-workspace-core`, `declare-workspace-samples-and-raw`); section 1 lists what they shadow. Taken ahead of slices 1 to 3 (session `25f3af97`), since XMLUI views superseded by Declare are being deprecated. | `components/Podcast.xmlui`; `Main.xmlui` `<Page url="/">` and `<Page url="/raw">` | 1,403 lines in `Podcast.xmlui` | bug 1, fixed on the fork (section 4) |
| 5 | **The welcome face and the New project dialog**: the last of the podcast genre; after it, XMLUI is optional for a podcast project. | `Main.xmlui` (the server-down face; `newProjectDialog`) | part of `Main.xmlui` | none beyond the include gate |
| 6 | **The screencast genre**: the canvas, ink and recording; last, and only if wanted. | `components/SceneEditor.xmlui` and the take tabs, `components/AnnotationCanvas.xmlui` | 606 lines in `SceneEditor.xmlui`, plus the tabs | the doorway wherever a page stages a prompt |

Gates that cut across slices: the `include`-across-origins limitation (bug 4, resolved on the fork, section 4) for every page, and the doorway (`declare/final/app.declare`'s `AskAgent`) for any page that stages a prompt.

## 4. Gates on the fork

The fork is `~/declarelang`; the repros for each bug are in `docs/declare-perf.md` ("Declare 0.8.0 runtime bugs met"). On 2026-12-14 a read-only look found all four present at `49c801d7` (0.8.0, which merges upstream v0.8.0), and upstream's one later commit touched none of them. The fork's `main` now carries a fix for each, one commit per fix, then the derived files:

| Gate | Bug | Fix on the fork's `main` | Status |
|---|---|---|---|
| 1 | A virtualized row holding replicated children throws on a long jump (`runtime/dist/engine/values.js` `cellOf`) | `ace1bf5b` runtime: virtualized lists survive long jumps; `showRow` finds its row (also fixed an older `Table.showRow` bug on virtualized tables found on the way) | fixed, committed |
| 2 | A method naming `Keyboard` beside `classroot` or `parent` gets them as null (`runtime/src/engine/objects.ts` `usesOf`, `runtime/src/expr.ts` `askingKeys`) | `c1098d45` a body naming Keyboard still gets parent and classroot | fixed, committed |
| 3 | The production build splits `a == (b ?? c)` at `==(` (`tools/declarec.mjs` `minifyBodies`) | `a0156c37` declarec keeps `a == (b ?? c)` whole | fixed, committed |
| 4 | A program on another origin cannot resolve its includes (`browser/compiler-client.js` `originDirFor()`) | `52e88227` a program on another origin finds its includes beside it | fixed, committed |
| | Derived artifacts | `1d983835` | Studio pins this commit |

Evidence so far: Studio's suites ran green on the `1d983835` tree with `virtualize = true`, and Studio's bundles are built from it. The transcript's arrival measured 702 ms building 9,508 views, against 1.8-2.5 s and about 16,000 views before, and the notes' arrival 31 ms against 110-130 (`docs/declare-perf.md`, Measurements). A further runtime change, the virtualizer sizing its window once before building rows, is expected to bring the arrival under half a second.

Upstream (`davidtemkin/declarelang`) has none of the fixes. The report back to its maintainer is Jon's, with the fixes in hand.

## 5. Build and bundle strategy, beside Cognitive Tours'

The comparison as given to Jon on 2026-12-14. Cognitive Tours' side is read from `~/cognitive-tours/declare/build.mjs`, `~/cognitive-tours/server.mjs`, `~/cognitive-tours/.github/workflows/pages.yml` and the "Faster first launch" section of `~/cognitive-tours/README.md`; Studio's from `declare/build.mjs`.

| | Cognitive Tours | Bram Studio |
|---|---|---|
| Programs | one, no includes | two (`declare/app.declare`, `declare/final/app.declare`) sharing `declare/shell.declare` by include |
| Bundle | hashed `app.<hash>.js` plus a `.local` manifest | fixed names `app.js` and `final.js`, with a stamp line inside naming the hash and every source file |
| Freshness check | a Node `server.mjs` checks the source hash at serve time and falls back to compiling in the browser | inside each page, at load time; since `16289c8` the pages are bundle-only: no compiler in the browser, nothing fetched from outside 127.0.0.1 (the Pages-site fallback is gone) |
| `dist/` | git-ignored | committed (`declare/dist/`) |
| Deploy | GitHub Pages: builds in CI, checks the compiled DOM with Playwright and axe-core | none: Bram serves the repo's files, the commit is the deploy |
| Declare | pinned at an upstream commit (v0.7.2) in README and the Pages workflow | built from the fork beside the repo (`DECLARE_HOME`, default `../declarelang`) |

The reason for every difference: Cognitive Tours has code running at serve time and at deploy time; Studio has neither, because Bram's static server serves files and no dotfiles, so the stamp rides in the bundle and nothing can check or build for the page.

The header comment of `declare/build.mjs` still describes the earlier fallback ("otherwise it compiles the source in the browser"); it predates `16289c8` and is stale on that point.

**Proposed for Studio:**

- Keep `dist/` committed, since there is no deploy step to build it.
- Record the fork commit the bundles were built from, in the stamp or the commit message.
- Boot each built bundle before committing it, as Cognitive Tours' Pages workflow checks its compiled DOM.
- One rebuild per program change, carried by the item that changes the program.
