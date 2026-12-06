# Other readings lists only the selected paragraph's readings

Status: superseded by 2026-12-05-other-readings-on-the-card.md (2026-12-05)

**Question:** The Workspace's **Other readings** panel listed every reading
in the episode, 708 for `ioh`. It built all those rows even while
collapsed, which made each re-render of the Workspace take seconds. Keep
the episode-wide list?

**Decision:** List only the selected paragraph's readings. With no card
selected, the panel shows a count and asks for a paragraph, and the rows
are built only while the panel is open (`e903ec6`). Jon: "I think 2 is
simpler for now if a need for episode-wide can revisit."

**Evidence:**

- Inspector export `~/Downloads/xs-trace-20261205T060109.json`: each
  re-render made Podcast re-render 6,889 components, most of them Other
  readings' 708 rows, rebuilt 11 times in the capture. A width change (the
  **bram** toggle) and the once-a-minute poll of `takes` and `sources`
  each triggered one; the poll's took 3.5 s and 2.8 s.
- Bram's trace after the first half of the change (rows built only while
  open), 2026-12-04 at 21:04–21:05 local: six **bram** toggles with the
  panel closed, none followed by a freeze over 1.3 s; two with it open,
  followed by 5.0 s and 5.8 s freezes. Selected-paragraph-only is what
  keeps the open panel small.
- Not yet measured: Podcast's component count per pass since `e903ec6`,
  and whether the minute poll still freezes the Workspace.

**Alternatives:**

- **A virtualized, fixed-height list** (a `List` about 400 px tall),
  keeping the episode-wide view. It would build only the 15 or so rows in
  view. It was the recommendation, but the simpler change was chosen. Its
  cost: the panel scrolls inside itself.
- **Keep the episode-wide list as it was.** Seconds-long freezes on every
  re-render.

**Revisit when:** someone misses the episode-wide list. The virtualized list
is the alternative to try then.
