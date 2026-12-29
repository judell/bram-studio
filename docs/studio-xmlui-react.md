# XMLUI to Declare in `bram-studio`

*Grounded in `bram-studio` (`main` at `f55cd5d`, including the landed `declare` branch through `aab08a9`), [docs/declare-roadmap.md](declare-roadmap.md), [docs/declare-perf.md](declare-perf.md), the compiled bundle `declare/dist/app.js`, and [Declare](https://github.com/davidtemkin/declarelang)'s own documentation ([`docs/declare.md`](https://github.com/davidtemkin/declarelang/blob/main/docs/declare.md), [`docs/guide/03-constraints.md`](https://github.com/davidtemkin/declarelang/blob/main/docs/guide/03-constraints.md), [`docs/guide/12-text.md`](https://github.com/davidtemkin/declarelang/blob/main/docs/guide/12-text.md), [`docs/guide/30-glossary.md`](https://davidtemkin.github.io/declarelang/apps/docs/docs.declare#guide/30-glossary)).*

---

## 1. The Core Insight: Declare Compiles Your UI into a Spreadsheet

The fastest way to understand [Declare](https://davidtemkin.github.io/declarelang/) — and why it performs 10×–30× faster than [XMLUI](https://www.xmlui.org/) on `bram-studio`'s 15,900-word transcripts — is to stop thinking about web frameworks and think about **how Excel actually works**:

- When you enter `=IF(A1<50, B1, C1)` in a spreadsheet, the sheet does not re-evaluate every cell in the workbook on every keystroke, nor does it ask you to write an `onA1Changed` event handler.
- It parses the formula **once at entry time**, builds a static **dependency graph (calc chain)** between cells, and when `A1` changes, it marks `A1` dirty and recalculates **only the downstream cells** in topological order. If a recalculated cell lands on the same value it already held, propagation stops.

**Declare compiles your entire UI into that exact engine — running in [WebAssembly](https://webassembly.org/) — where every coordinate, width, color, label, layout box, and visibility flag is a formula cell.** Even Declare's embedded WASM kernel in `declare/dist/app.js` uses spreadsheet vocabulary: `kernel_add_cell`, `kernel_add_rule`, `kernel_dirty`, `kernel_settle`.

This creates a clean three-way contrast across UI architectures:

1. **Imperative (jQuery / raw DOM):** *"When X happens, go find Y and mutate it."* Easy to forget an update → stale UI.
2. **Re-render + diff ([React](https://react.dev/) / XMLUI):** *"When anything changes, re-run the whole component function to build a new tree, then diff it against the old tree."* Clean model, expensive at scale → forces memoization and manual component firewalls.
3. **Compiled spreadsheet / constraints (Declare):** *"Every attribute is a cell. Write a formula `{ ... }` in the cell once; the compiler wires the dependency graph ahead of time; when an input cell changes, only the cells downstream of it recalculate."*

### What Declare adds on top of a spreadsheet

A UI isn't a flat grid of numbers, so Declare extends the spreadsheet model in three specific ways:

1. **Cells live on a tree of UI objects, not a 2D grid:** Every visual attribute (`x`, `y`, `width`, `height`, `fill`, `text`, `visible`), every layout calculation (`SimpleLayout`, `WrappingLayout`), and every replicated list row participates in the same dependency graph.
2. **Locked vs. overwritable formulas:** In Excel, typing `42` into `C1` silently destroys its formula. Declare splits this into two explicit forms:
   - A **constraint** (`width = { parent.width - 40 }`) is a **locked formula** — the runtime owns it and refuses direct assignment (`width = 200`). To change it, change its inputs.
   - A **formula** (`mode: string = { isVideo ? "video" : "audio" }`) is an **overwritable default** — it stays live until imperative code assigns `mode = "custom"`, which replaces it with a plain value.
3. **Batched transactions (`settle`) and the settle loop:** See below.

### Unpacking `settle` and the settle loop

Suppose a click handler writes three state attributes (`a = 1; b = 2; c = 3`) and inserts a row into a dataset:

1. **Phase 0 — Handler runs synchronously (no cascade yet):** Each `=` writes the cell and marks it dirty, *without* running any constraints yet. Inside the handler, reading `a` returns `1`, while derived attributes still hold their pre-click values — you never observe a half-recomputed UI mid-handler.
2. **Phase 1 — Round 1 of `settle` (when the handler returns):**
   - **Constraints:** The WASM kernel topologically evaluates only the dirty downstream cells.
   - **Structure:** Any `datapath` replication (`[]`) reconciles its template view directly against the updated array — **adding** views for new keys (`id` or `identityKey`), **removing** views whose records left (firing `onRetire`, or recycling them in a virtualized table), and **reusing** existing instances whose key stayed put so local state survives without `.map()` diffing. In the same step, `visible = { ... }` updates a view's **presence**: unlike `opacity = 0` (still takes space and clicks) and unlike `exists = false` (unmounts the view), `visible = false` removes the view from both layout/auto-sizing and hit-testing without destroying it, so the layout pass that follows immediately closes the gap in the same frame.
   - **Layout:** Affected `SimpleLayout` / `WrappingLayout` place-passes recompute `(x, y, width, height)`.
   - **`afterSettle(fn)` callbacks:** Any one-shot post-layout callback queued by the handler runs *now* — e.g. `app.list.scrollTo(Infinity)` once the newly added row actually exists and has a height.
   - **`onChange` crossings:** Any `trackChanges` observer whose watched value crossed into a new state fires now.
3. **Phase 2 — Extra rounds (only if needed):** If `afterSettle` or `onChange` assigned any attributes, the kernel runs Round 2 (constraints → structure → layout → …), repeating until a round assigns nothing. A runaway loop is halted at 100 rounds with an error naming what kept writing.
4. **Phase 3 — One paint:** Only after the final round finishes does the renderer flush changed visual properties (`setX`, `setFill`, etc.) to the screen. Nothing ever paints mid-settle.

**How animations (`Spring`, `Animator`) fit the exact same loop:** Declare has no separate animation engine. On each [`requestAnimationFrame`](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) (~60 Hz), a `Spring` integrates one physics step (`dt`) and writes its new value (say `x = 142.3`) into the target cell — triggering one tiny `settle` for that frame. Because layout and constraints live in the same settle loop, everything derived from `x` moves in lock-step on every frame.

---

## 2. The Language, Terminology, and Compiler Pipeline

### Why the word "constraint"?

In everyday English (or SQL / [Auto Layout](https://developer.apple.com/library/archive/documentation/UserExperience/Conceptual/AutolayoutPG/)), "constraint" sounds like a restriction (`x > 0`) or a two-way simultaneous-equation solver (`a + b = 100`). Declare's constraint is neither — it inherits the term from classic one-way dataflow UI research ([Sketchpad](https://en.wikipedia.org/wiki/Sketchpad), [ThingLab](https://en.wikipedia.org/wiki/ThingLab), [Garnet](https://www.cs.cmu.edu/~garnet/), and David Temkin's earlier **[OpenLaszlo](https://en.wikipedia.org/wiki/OpenLaszlo)**), where a one-way reactive formula *constrains* an attribute to stay equal to an expression over other attributes.

### Reactive facts (and how they feed the settle loop)

A **fact** is a reactive cell whose **writer is the runtime/platform**, and whose **readers are your constraints**. You can read or constrain on a fact anywhere, and assigning one (`hovered = true`) is a compile error:

- **Pointer & focus facts:** `hovered` (true while the view is on the topmost visible hit chain under the pointer; always false on touch), `pressed` (pointer-down or keyboard press on a `Control`), `focused`. These replace both CSS `:hover`/`:active`/`:focus` and JS `onMouseEnter`/`onMouseLeave` boilerplate.
- **Geometry & scroll facts:** `scrollY`, `userScrolling`, `contentWidth`, `contentHeight`, `truncated` (whether `maxLines` ellipsized a `Text`).
- **Async & motion facts:** `DataSource.loaded` / `failed`, `Image.loaded`, `Font.loaded`, `Spring.running` / `arrived`.
- **Host facts on `App`:** `app.width`, `app.height`, `app.systemDark`, `app.pointerX`.

**How facts drive the settle loop:** When the pointer moves onto a button, a network response arrives, or the user resizes the window, the runtime writes the updated fact cell (`hovered = true`, `loaded = true`, `app.width = 1100`) and triggers a **settle**. Every constraint and `State` reading that fact (`fill = { hovered ? … }`, `State [ applied = { hovered } ]`, `visible = { data.loaded }`) updates together in that settle and paints in one frame.

### Core glossary (`docs/guide/30-glossary.md`)

Declare assigns **one word per idea**:

- **Constraint** (`attr = { expr }`): A standing **relationship** (plain-English gloss) that **derives** an attribute value and refuses direct writes.
- **Attribute** (`count: number = 0`): Named value on a node, either *set* (`width = 300`) or *declared* (mutable state). Plain `=` writes and notifies; there is no `setState`.
- **Formula** (`mode: string = { expr }`): A declared attribute with a `{ }` default; an imperative assignment replaces it.
- **Binding** (`datapath`, `:path`, `<->`): Reserved strictly for **data**, never for `{ }`. Data binding points views at a `Dataset` cursor; two-way binding (`<->`) is shorthand for `value = { place }` + a `commit` handler writing back to `place`.
- **Class / instance / `classroot` / non-visual child:** Every capitalized tag is a class — visual (`View`, `Control`) or non-visual (`Node`, `Dataset`, `DataSource`, `Spring`, `Animator`, `Time`, `KeyListener`). `classroot` reaches the enclosing class instance from any nesting depth.
- **Replication (`[]`), `identityKey`, `virtualize`, `schema`:** There is no `{items.map(...)}` or `{cond && ...}` in the `[ ]` tree. Repeating views come only from `datapath = :words[]` (matched across updates by `id` or `identityKey`), with `virtualize = true` keeping off-screen rows logical. A `schema` is both a compile-time [TypeScript](https://www.typescriptlang.org/) type and a runtime boundary validator.
- **State / `edit` / Island:** `State` applies reversible attribute overrides while a condition holds (and reverts them cleanly when it lifts); `edit` (`admit`/`commit`/`commitOn`) separates live typing from committed state; `DOMIsland`/`AppIsland` isolate foreign web content or nested Declare apps (`provides`/`exposes`, `post`/`postToHost`).

### Context: what `WordChip` is in `bram-studio`

In `bram-studio`, a podcast episode is a timed stream of ~15,900 individual words. In the **Final transcript** (`declare/final/app.declare`), **Listen** (`declare/app.declare`), and **Workspace Samples mode** (`declare/workspace/app.declare`), each word is rendered as its own interactive view — `class WordChip extends Control` (or `RowChip`) — rather than one flat block of text. Making each word a `WordChip` lets individual words be clicked, Shift-clicked, dragged into ranges, shaded for annotations, or highlighted word-by-word during audio playback. Because a full episode has ~15,900 words, `WordChip` is the stress test for every reactive and layout claim in this document.

### What `{ }` means

Declare has only two bracket types in the entire language:
- **`[ ... ]`** = the **UI tree and compiler-owned bare literals** (`width = 100%`, `fill = navy`, `x = center`).
- **`{ ... }`** = **"you are now in TypeScript"** (plus `:path` data reads; bare literals like `100%` or `navy` stop working inside `{ }`).

| Position | Example | Meaning |
|---|---|---|
| Setting an attribute | `fill = { hovered ? 0x4169E1 : 0x191970 }` | Live **constraint** (locked formula). |
| Declaring an attribute | `mode: string = { isVideo ? "video" : "audio" }` | Live **formula** (overwritable default). |
| Method / handler body | `onClick() { v = (v + 30) % 100 }` | Imperative TypeScript statements (runs on call). |
| `script` block | `script { function fmt(n: number) { … } }` | Plain TypeScript wholly outside the reactive graph. |

### The `warm` example: compile-time extraction vs. runtime tracking

In `docs/guide/03-constraints.md`:
```declare
v: number = 42,
cool: Color = dodgerblue,
warm: Color = tomato,
...
fill = { v < 50 ? cool : warm }
```

`warm` highlights the sharpest break between **runtime trackers** ([MobX](https://mobx.js.org/), [Solid](https://www.solidjs.com/), [Vue](https://vuejs.org/), [Signals](https://github.com/tc39/proposal-signals)) and **Declare's compiler**:

- While `v` is `30`, `v < 50` is true, so at runtime JavaScript never executes `: warm`. A runtime tracker subscribes only to `v` and `cool`, then dynamically tears down and rewires subscriptions if `v` later crosses `50`.
- **Declare's compiler** reads the syntax tree ahead of time and wires **every potential dependency**: `v`, `cool`, *and* `warm`.
- If `warm` changes while `v` is `30`, the expression re-evaluates, lands on `cool` again — the exact same value `fill` already holds — and Declare's rule (**only a change notifies**) stops propagation dead with zero repaint.
- In exchange for that negligible no-op check, Declare wires the dependency graph **once at link time**, never mutates subscription lists during normal reads, and eliminates missed-dependency stale-UI bugs.

### Static `deps` vs. "genuinely dynamic" runtime fallback vs. `DECLARE7001`

Every constraint expression lands in one of three compiler buckets (visible in `declare/dist/app.js` as `EXPR`, `BODY`, and `DYNAMIC`):

1. **Bucket 1 — Statically wired (the fast path; almost all constraints):**
   The compiler names the exact node and attribute from the source (including walking through your class methods) and emits a static `deps` array into the compiled IR. Literally from `declare/dist/app.js`, for `WordChip.on` (whether this word is currently being spoken on the Listen page):
   ```json
   {"name":"on","type":"boolean","def":{"kind":"code","src":"\u0000437","deps":[":id","this.$root.currentId"]}}
   ```
   At boot, the WASM kernel wires `WordChip.on` directly to `:id` and `app.currentId` once. Runtime reads are plain field accesses.
2. **Bucket 2 — "Genuinely dynamic" reads → automatic runtime tracking fallback:**
   Valid TypeScript where *which specific object instance gets read only exists at runtime* — the exact analogue of Excel's `INDIRECT()`/`OFFSET()` fallback:
   - Reading through a method's return value: `text = { app.activeSpeaker()?.name ?? "" }` (the compiler sees `.name`, but which `Speaker` instance `activeSpeaker()` returns depends on runtime state).
   - Reading through a closure parameter or local alias: `items.filter((row) => row.selected)` or `const target = flag ? a : b; return target.width`.
   Declare does *not* error here: it marks that one constraint `DYNAMIC`, briefly enabling runtime read-observation (`kernel_track`) when it runs and rewiring its edges automatically.
3. **Bucket 3 — Unfollowable or illegal patterns → compile error (`DECLARE7001`):**
   Patterns that would be silently stale, cyclic, or violate Declare's data-not-tree model are refused at compile time with an exact rewrite:
   - **Passing a node into a `script` block:** `{ fmt(this) }` — `script` is outside the reactive graph and the reference `this` never changes when `this.width` changes. Pass the value (`{ fmt(this.width) }`), or make `fmt` a class method.
   - **Dynamic key lookup on a scope word:** `{ this[someKey] }` or `{ parent[fieldName] }`. Name the attribute or branch in a method.
   - **Aggregating the live view tree:** `{ children.map((c) => c.width) }`. Layout belongs in a `Layout` class; counts belong on the `Dataset`.
   - **Self-cycles:** `total = { total + tax }`. Derive from a separate base attribute (`subtotal + tax`).

### What `declarec` actually emits (verified in `declare/dist/app.js`)

When `node declare/build.mjs` runs `declarec`'s `buildProduction`:
1. **Parse & typecheck (`checker`):** Splits `[ ]` (tree/literals/schemas) from `{ }` (strict TypeScript typechecked against every class API and `schema`).
2. **Static dependency extraction:** Walks every constraint AST (including method calls) and attaches static `deps` lists (or flags `DYNAMIC`, or rejects `DECLARE7001`).
3. **Lowering to a flat JS function table:** Strips TypeScript types and emits every constraint and method as a plain JS function in an indexed array (`NI` in `declare/dist/app.js`), referenced by slot (`"\u0000437"`). Zero expression interpreter, zero `Proxy` traps, zero async unwrapper at runtime.
4. **Embedding the WASM kernel:** Bundles the WebAssembly constraint/layout kernel (`kernel_load`, `kernel_add_cell`, `kernel_add_rule`, `kernel_layout_add`, `kernel_extent_add`, `kernel_settle`) plus a second WASM module for pixel filters (`filter_blur`, `filter_matrix`).
5. **Compiler-free packaging:** Strips the compiler completely (`capabilities.absent` includes `"compiler"`), and `declare/build.mjs` prepends a SHA-256 stamp over the entire `.declare` dependency closure so each page refuses to boot a stale bundle.

---

## 3. React & CSS Eliminated — and Why CSS *Has* to Not Matter

**Is it fair to say XMLUI hides React and CSS while Declare gets rid of them completely?**
**Yes** — 100% true for React, 100% true for CSS as a programming and layout model, with one important paint-backend nuance on the web — and one genuine engineering risk around text measurement.

- **XMLUI hides React and CSS — and stacks layers on top of them.** Under `.xmlui` sits React (VDOM reconciliation, `useMemo`, un-memoized `Items` passing fresh `renderChild` closures), browser CSS layout/theming, *and* XMLUI's own async expression interpreter (`p2`/`h2`) plus copy-on-write [`Proxy`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy) state wrapper (`uAt`). When data scales, you pay all four layers.
- **Declare eliminates React 100%** (no VDOM, no reconciliation, no hooks, no component re-render passes) and **eliminates CSS as a language and layout engine 100%** (`docs/declare.md`):

| CSS / Web mechanism | Status in Declare | Declare's replacement |
|---|---|---|
| Stylesheets, selectors, cascade, specificity | **Gone** | Direct attributes on views (`fill`, `stroke`, `cornerRadius`, `opacity`, `padding`). |
| CSS inheritance & custom properties | **Gone** | Explicit lexical `provided("theme")` and the 5 provided *text face* attributes; fixed precedence (**local always wins**, zero specificity battles). |
| Media queries & container queries | **Gone** | Ordinary constraints reading `app.width` or `parent.width`. |
| Flexbox & CSS Grid | **Gone** | First-class layout objects (`SimpleLayout`, `WrappingLayout`, custom `Layout` subclasses) placed inside each view's **content box** (box minus `padding`), solved by Declare's own layout pass backed by the embedded WASM kernel. |
| Browser line-breaking & text sizing | **Bypassed for sizing** | Offscreen [Canvas 2D](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API) `measureText` + JS word wrapper + 50,000-entry metrics cache (see caveat below). |
| `z-index` & stacking contexts | **Gone** | Stacking is declaration order; overlays live in `OverlayStrata`. |
| `:hover` / `:focus` / CSS transitions | **Gone** | Reactive facts (`hovered`, `pressed`, `focused`), reversible `State` bundles, and physics-based `Spring` / `Animator` nodes in the settle loop. |

### The DOM backend nuance — and why CSS *has* to not matter

`bram-studio` builds with `render: "dom"` (`declare/build.mjs:78`). In that mode, Declare still creates DOM nodes (`div`, `span`, `canvas`, [ARIA](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA) attributes) and stamps computed inline `element.style.*` properties (`position`, `left`, `top`, `width`, `height`, `transform`, `overflow`, `background`, `pointerEvents`, `zIndex`). *(Plus two lines of `<style>` in `declare/index.html` for the pre-boot loading banner.)*

Crucially, **that is a dumb compositor/paint backend, not CSS layout.** The browser is not computing flexbox, resolving selectors, or cascading stylesheets — Declare's WASM kernel has already solved every view's exact `(x, y, width, height)` and writes those coordinates to DOM nodes purely to borrow crisp text rendering, native scrolling, `<video>`/`<audio>`, and screen-reader accessibility.

And on Declare's **Canvas 2D, experimental [WebGPU](https://www.w3.org/TR/webgpu/), and native macOS renderers**, even that DOM/inline-style layer disappears completely — **which means CSS *has* to not matter.** Because one `.declare` program is designed to run unchanged across DOM, Canvas, WebGPU, and native hosts:
- CSS *cannot* be part of the programming contract. Any app relying on CSS cascade, flexbox, media queries, [`<mark>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/mark) background painting, `::selection`, or `getComputedStyle` would immediately break on every non-DOM renderer.
- Every geometric and visual rule must be solvable inside Declare's own engine (enforcing the *one-geometry rule*: painting, hit-testing, and layout all read the same transformed box).

### Reality check: Declare's Canvas/JS text wrapper and metrics cache

Moving text measurement out of the browser's layout engine *does* sound sketchy at first blush — and skepticism here is well-founded. What `declare/dist/app.js` actually does:

- **Why Declare has to do it:** Before Declare can place paragraph #2 underneath paragraph #1 in a `SimpleLayout`, its layout kernel must know *how many lines tall* paragraph #1 will be at width `W`. Asking the browser DOM (`offsetHeight` / `getBoundingClientRect`) would force synchronous CSS reflows mid-layout and does not exist at all on Canvas 2D, WebGPU, or headless builds.
- **How it works, step by step (`declare/dist/app.js`):**
  1. **Measure widths offscreen ([`CanvasRenderingContext2D.measureText()`](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/measureText)):** Declare keeps one hidden `<canvas>` in memory, sets `ctx.font` to the `Text` view's font string, and calls `ctx.measureText(piece).width` to measure glyph runs without touching the DOM.
  2. **Cache with font invalidation:** Widths and wrapped line arrays live in a 50,000-entry `Map` cache; when a web font finishes loading, `document.fonts` fires [`loadingdone`](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/loadingdone_event), which clears the cache so text re-measures with the real face.
  3. **Find break points ([`Intl.Segmenter`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter)):** English breaks mostly on spaces and hyphens, while [CJK](https://en.wikipedia.org/wiki/CJK_characters) and [Thai](https://en.wikipedia.org/wiki/Thai_script) have no word spaces. Rather than shipping Unicode line-break tables, Declare delegates to the browser's built-in `Intl.Segmenter` (`granularity: "grapheme"` for CJK clusters plus basic punctuation checks, `"word"` for Thai boundaries).
  4. **Pack lines greedily + `maxLines` ellipsis:** It walks segments left-to-right, starting a new line whenever `measureText(line + chunk).width > boxWidth`, giving the exact line count and height (and trimming the final line with `"…"` when `maxLines` clamps it).
  5. **Paint on `render: "dom"` ([`white-space: pre-wrap`](https://developer.mozilla.org/en-US/docs/Web/CSS/white-space)):** On Canvas/WebGPU, Declare draws each computed line directly with `ctx.fillText()`. On `render: "dom"`, it passes the string into a DOM element sized to that computed box with `white-space: pre-wrap` so the browser paints crisp native glyphs.
- **Where the real risk lives:** Re-implementing Unicode line-breaking ([UAX #14](https://unicode.org/reports/tr14/)) outside [HarfBuzz](https://harfbuzz.github.io/)/browser layout is famously subtle:
  1. **Canvas vs. DOM subpixel drift:** `CanvasRenderingContext2D.measureText()` can occasionally differ by fractions of a pixel from the DOM's font shaping/kerning/ligatures, meaning DOM `pre-wrap` can wrap a borderline line one word earlier or later than the Canvas measurer predicted — causing a 1-line clip or gap.
  2. **Complex scripts:** Greedy space-splitting + basic CJK/Thai `Intl.Segmenter` covers English/Latin UI copy well (and works cleanly for `bram-studio`), but falls well short of full browser [BiDi](https://unicode.org/reports/tr9/)/[Arabic](https://en.wikipedia.org/wiki/Arabic_script)/[Indic](https://en.wikipedia.org/wiki/Brahmic_scripts) shaping and subtle typographic line-breaking rules.

In short: it is a pragmatic, fast engineering trade-off (and leans on `Intl.Segmenter` rather than naive string slicing), **not** magic — and it is one of the real long-tail risks of owning layout outside the browser engine.

---

## 4. Concrete Trade-Offs of Leaving Browser DOM/CSS Semantics Behind

That same invariant ("CSS must not matter because DOM is only one renderer") explains the two deliberate UX divergences in `declare/workspace/app.declare` and `declare/final/app.declare`:

### Find hits: colored text instead of a background highlight mark
- **In XMLUI:** `<Text value="{$item.text}" highlightText="{findNeedle}" highlightActiveIndex="..." />` (`components/Podcast.xmlui:1379`) delegates to HTML/CSS `<mark>` background boxes behind matched character spans.
- **In Declare:** Paragraph text in Edit text and Raw transcript mode uses `HTMLText` fed by a small helper (`highlightHtml(text, needle, activeOcc)` in `declare/workspace/app.declare:144–160`). That helper escapes the plain text and wraps each match in `<span class='FindHit'>…</span>` — or `<span class='FindActive'>…</span>` for the currently active occurrence. The `HTMLText` view (`declare/workspace/app.declare:610–616, 701–707`) then binds those two class names via `textStyles` to top-level `style` records (with light/dark `textColor` overrides):
  ```declare
  style FindHit    [ textColor = #9A5B00, fontWeight = semibold ]
  style FindActive [ textColor = #1D4ED8, fontWeight = bold, underline = true ]
  ```
- **Why inline run backgrounds aren't yet a cross-renderer text primitive:** A `View` is a rectangle (it has `fill`, `stroke`, `cornerRadius`). An inline `style` run inside flowing prose (`HTMLText` / `Markdown`) is *not* a view — it is a range of glyphs inside a wrapped paragraph. On HTML/CSS, `<mark>` gets a background box for free because the browser's inline box layout engine tracks per-span rects across line wraps. On Canvas 2D (`ctx.fillText`), WebGPU glyph atlases, and native text layers, painting a background behind an arbitrary wrapped substring requires computing multi-line per-run highlight rectangles (splitting a match across line breaks, handling padding/corners, painting them behind the glyphs in a separate pass). Declare's `style` record (`docs/guide/12-text.md`) currently implements only **glyph-level** attributes (`textColor`, `textFill`, `textStroke`, `textShadow`, `fontWeight`, `italic`, `underline`, `strike`, `fontSize`, `fontFamily`, `letterSpacing`), not per-run background boxes. *(Declare does offer `tagViews` to embed real `View` chips inside rich text, which could paint a background, though wrapping every Find hit as a live view adds view-tree overhead compared to a lightweight text run.)*
- **Contrast with `FinalTranscript`:** On `declare/final/app.declare`, every word is already a `WordChip` view (`class WordChip extends RowChip`). Because a `View` *does* have `fill` and `cornerRadius`, Final transcript paints background chips behind matched words — at the cost of one view per visible word (which is why virtualization is essential there).

### Word-range selection: custom chip logic instead of browser text selection
- **In XMLUI:** Because words are DOM elements in a flow, users drag across them with native browser text selection ([`window.getSelection()`](https://developer.mozilla.org/en-US/docs/Web/API/Window/getSelection)), and `Podcast.xmlui` reads the selected range back from the browser (which still hit XMLUI gaps — e.g. [`xmlui-org/xmlui#3959`](https://github.com/xmlui-org/xmlui/issues/3959) for caret/selection events and a missing `clearTextSelection()` API).
- **In Declare:** There is no cross-view browser DOM selection model. Both `FinalTranscript` (`declare/final/app.declare:496–600, 829–834`) and Workspace Samples mode (`declare/workspace/app.declare:441–455`) implement word-range selection explicitly on `WordChip extends Control`:
  - **Click** starts a stretch at `wid` (giving keyboard-first selection, unlike XMLUI's drag/double-click-only selection).
  - **Shift-click** extends the range from anchor to clicked word; **double-click** (Samples mode) picks one word.
  - **Drag** uses Declare's raw pointer layer (`onPointerDown` capture + `app.viewAt(x, y)` on Final transcript; pointer-over tracking while dragging in Samples mode), claiming the gesture so the enclosing `Table` doesn't hijack it as a scroll.
- **The trade-off:** ~40–60 lines of explicit selection state (`selA`, `selF`, `inRange`) in exchange for deterministic, cross-renderer behavior free of browser `Range`/`Selection` quirks.

---

## 5. Architectural Payoff in `bram-studio`

Measured on the Volts project (160 turns, 15,900 words, 69 notes — `docs/declare-perf.md`):

| Action | XMLUI | Declare (virtualized) |
|---|---|---|
| Initial arrival | 2.8 s first words; main thread busy 6.6 s (12 long tasks) | 407 ms arrival; quiet at ~1 s |
| Word click | 174 ms | 12.6 ms (+ 7 ms paint) |
| Provisional stepper | 930 ms (5 long tasks) | 33 ms |
| Note add / edit / delete | 30–70 s before escape hatches; 1.3–1.4 s after | 3 ms arrival (32–74 ms incl. dialog motion) |

Just as important as the latency numbers, Declare eliminated **two entire classes of workarounds** that had accumulated in the XMLUI codebase:

### 1. Eliminated `index.html` escape hatches around XMLUI's interpreter and DOM
- **`window.studioProvRows` (`index.html:219–245`):** Binary-searching 160 turns for 69 provisional notes inside XMLUI's async interpreter over proxied state hit XMLUI's **30-second handler timeout** (44–62 one-second freezes per delete). Hoisting it to plain JS in `index.html` cut the search itself to `0.1 ms` — yet merely passing `(ft.value && ft.value.turns) || []` into it *still* cost `~750–800 ms` per note edit because XMLUI's async promise-unwrapper (`p2`) walked and awaited all 160 turns and 15,900 word objects through `Proxy` traps before calling the function.
- **`window.studioFindPlan` and `window.studioFindWordMarks` (`index.html:169–271`):** Counting matches and mapping phrase hits across virtualized rows had to be moved into `index.html` with ad-hoc `window["__studioFind_" + cacheId]` memo slots to keep XMLUI's interpreter from re-walking thousands of proxied records per render pass.
- **`window.studioMarkCard` and `window.studioPlaceCard` (`index.html:302–356`):** Toggling Samples mode changed card heights and jumped the list; waiting on [`xmlui-org/xmlui#3961`](https://github.com/xmlui-org/xmlui/issues/3961) (`List` row alignment API), `index.html` had to query `[data-automation-id*="para-card-"]`, walk ancestors via `getComputedStyle(p).overflowY`, measure `getBoundingClientRect()`, and repeatedly patch `scrollTop` inside `onVisibleRangeDidChange`.

In Declare, `findCounts`, `findAt`, binary search over placed notes, and word-mark derivation are ordinary TypeScript inside the `.declare` files compiled to native V8 JS, and row landing uses first-class `Table.showRow` / `scrollIntoView` / `afterSettle`.

### 2. Eliminated manual component-isolation firewalls for React re-renders
Because XMLUI re-evaluates bindings across a scope and reconciles React subtrees — tracked upstream in [`xmlui-org/xmlui#3941`](https://github.com/xmlui-org/xmlui/issues/3941) (read-scoped rendering / eliminating unnecessary container redraws, tested across four candidate builds in `bram-studio` alongside render-trace [`xmlui-org/xmlui#3942`](https://github.com/xmlui-org/xmlui/issues/3942)) and documented as XMLUI's own workaround pattern [`confine-a-hot-input-to-its-own-component`](https://www.xmlui.org/docs/howto/confine-a-hot-input-to-its-own-component) (cited in 8 separate components in `bram-studio`) — the XMLUI app had to carve artificial component walls purely to contain re-renders:

- **`components/SceneEditor.xmlui` (lines 1–20):** Split out of `Main.xmlui` because at App scope every select, add, move, or text commit re-ran all 54 App variables' bindings and spent **1.2–2.8 s** re-rendering. `CutTab`, `PauseTab`, `NarrateTab`, and `UndoTab` were further split and driven via imperative methods (`cutTab.setBusy(b)`, `annotTab.refresh()`) so edits wouldn't re-render sibling tabs (while also avoiding [`xmlui-org/xmlui#3940`](https://github.com/xmlui-org/xmlui/issues/3940) component-variable scoping bugs inside `Items` rows).
- **`components/AnnotationCanvas.xmlui` (lines 1–24):** Split out of `SceneEditor` because every pointer drag move cost `~200 ms`, every 40 ms playback tick cost `~220 ms`, and every sprite reply cost `225–920 ms` when the parent re-rendered. Even `<Video>` had to be passed via `<Slot />` just to isolate `setTime(t)` updates.

In Declare, there is no component re-render cycle to fence off: updating `app.head` at 60 Hz or dragging a handle marks only the exact cells that depend on it. You create classes for modularity and reuse, never as reconciliation firewalls.

---

## 6. Evaluating `bram-studio`'s Transition: Status, Costs, and Recommendation

### Already shipped on Declare
- Shared header/nav: `declare/shell.declare` (392 lines)
- **Listen:** `declare/app.declare` (296 lines — Declare-only, live cut-skipping playback)
- **Final transcript:** `declare/final/app.declare` (1,303 lines)
- **Workspace + Raw transcript:** `declare/workspace/app.declare` (2,060 lines — Edit text, Samples mode, `?view=raw`)

### Real costs encountered
- **Platform maturity & fork delta:** Reaching green suites initially required 7 runtime/compiler fixes on a local fork (`~/declarelang`). All of them have since landed upstream on `davidtemkin/declarelang` `main`: [PR #44](https://github.com/davidtemkin/declarelang/pull/44) at `6f91ddd4` (`Keyboard` bodies, production-build minifier, cross-origin includes, layout give-back, sibling row plans, and virtualized list first fill, alongside `c4bbf287`'s virtualized row-plan work), then [PR #46](https://github.com/davidtemkin/declarelang/pull/46) at `5bfdac49` (the `Media.load()` readiness reset and `Table.showRow` on a virtualized list). Since 2026-12-19 Studio's bundles are built from upstream `main`: first `c0569818`, the derived artifacts after the two commits on [issue #47](https://github.com/davidtemkin/declarelang/issues/47) (Jon's report of a constraint cycle in a replicated list): `fcc9ec99` "Rows share nothing", which turns row sharing off, and `92551068`, which removes it from the engine; then, from 2026-12-22, `eb2b3c58`, after [PR #48](https://github.com/davidtemkin/declarelang/pull/48)'s aria-owns reading-order fix (`bfd8d9fd`), the fork's last fix to land; and from 2026-12-29 Declare `v0.9.0` (`d053d3099`), the four programs migrated to its theme and overlay forms. Nothing fork-only remains, and the fork is a staging branch for the next fix.
- **Source verbosity (~1.4–1.5×):** `Podcast.xmlui` (1,403 lines) → `declare/workspace/app.declare` (2,060 lines); `FinalTranscript` + helpers (~891 lines) → `declare/final/app.declare` (1,303 lines), due to explicit schemas, custom chrome, and spelled-out layouts.
- **Separate page bundles:** Each Declare page is currently its own HTML entry point + committed 653–966 KB bundle (`declare/dist/{app,final,workspace}.js`).

### How far *can* it go?
**Technically, 100% of `bram-studio`.** Everything remaining in XMLUI is smaller or structurally cleaner than what's already ported:
1. **Final video** (`components/FinalVideo.xmlui`, 246 lines)
2. **Manage** (`Main.xmlui`, ~245 lines)
3. **Settings + SpeechEngines + Audio bench** (`components/Settings.xmlui` 423 lines + 58 + ~85 in `Main.xmlui`)
4. **Welcome face + New project dialog** (`Main.xmlui`)
5. **Screencast genre** (`components/SceneEditor.xmlui` 606 lines, `components/AnnotationCanvas.xmlui` 150 lines, plus 10 smaller tab/timeline components totaling ~850 lines). Even `AnnotationCanvas` maps directly to Declare's raw pointer capture, `draw(DrawContext)`, and `Video`, with `/__shell/doorway.js` (already bridged) and `/__shell/dictation.js` / `studio-dictation.js` as the only host bridges.

### How far *should* it go?
1. **Done (2026-12-19, re-pinned 2026-12-22, upgraded 2026-12-29): the last fork-only fixes are upstream and Studio's bundles are pinned to upstream Declare, now `v0.9.0` (`d053d3099`).** The local fork retires to a staging branch; the next engine fix goes upstream first and Studio re-pins after it merges.
2. **Finish the podcast genre completely** (Final video → Manage → Settings → Welcome / New project) and retire the shadowed XMLUI podcast views (`Podcast.xmlui`, `FinalTranscript.xmlui`, `FinalVideo.xmlui`, `NoteDialog.xmlui`, `FindBar.xmlui`). You have already absorbed ~75% of the podcast migration cost; leaving the last ~1,000 lines in XMLUI keeps you paying a permanent **split-brain tax** (two shells, dual dark-mode boot scripts, Settings switches, and full-page reloads between tabs). Once all podcast views are Declare, you can optionally unify them into one Declare app with `location` routing.
3. **Hold off on Screencast (`SceneEditor` + tabs)** unless screencasts are an active track or you specifically want to delete `vendor/xmlui-standalone.umd.js` and `Main.xmlui` from the repo. It is ~1,600 lines of working code where XMLUI is not hitting the word-count scaling wall that broke podcast transcripts.

---

## 7. Conclusion: XMLUI for Documents, Declare for Apps

Taken together, the measurements, the workarounds, and the trade-offs validate an intuition that had already started to form before this evaluation: **XMLUI for documents, Declare for apps.**

- **XMLUI is built for document-shaped web surfaces:** pages, dashboards, settings screens, admin forms, and reading views where HTML/CSS and browser DOM semantics are an asset rather than a tax. You get concise stock widgets, native browser text selection, `<mark>` search highlights, full browser text shaping/BiDi, and low line counts — as long as state stays coarse-grained and lists stay modest.
- **Declare is built for dense, stateful interactive applications:** workspaces where thousands of live elements, continuous 60 Hz playheads, drag manipulation, and fine-grained reactive edits have to stay effortless. By compiling the UI into a WebAssembly spreadsheet calc engine and owning layout end-to-end, Declare eliminates React re-render firewalls, proxy-interpreter escape hatches, and CSS cascade surprises — at the cost of explicitly modeling app behaviors (like chip selection and inline hit styling) that browser documents hand you for free.

`bram-studio`'s podcast workspace and Final transcript crossed the line from "document" into "app" the moment a single transcript meant 15,900 interactive words, live audio alignment, and overlapping annotations — which is why moving them to Declare felt like stepping out of mud, while forms like Settings and Manage never hurt nearly as much in XMLUI.
