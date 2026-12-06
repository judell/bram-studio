# Other readings are listed on the selected card, where two or more engines agree

Status: decided 2026-12-05 · revisit when a reading one engine alone heard turns out to be missed

**Question:** The Workspace listed a paragraph's other readings (what the
other speech engines heard differently) in an **Other readings** fold in
the left pane, while you edit in a card on the right. A clear win like
"about" → "you both" (3 of 3 engines) had to be hunted for among about 15
rows. How should the readings worth acting on reach you?

**Decision:** The selected card lists them under its footer, one row each:
"3 of 3 heard “to see you both here.” for “to see about here.”", with
**Use this** and **Leave it**. Only readings two or more engines agree on,
and only ones Use this can apply. **Leave it** is remembered
(`readings-left.json` in the transcript's folder). No panel, no count, no
caret. Jon, 2026-12-05 (session `f08983d2`):

- "Only the card and let's get rid of the panel. It is overwhelming and confusing."
- "useless offers when parakeet heard nothing and only apple heard introductions, only make the offer with at least 2 second opinions"
- "the n other reading is useless … No click on the word needed after all"

<details>
<summary><b>Evidence</b></summary>

- Screenshot `~/.cache/bram/paste/1796528870561-bfa48e08.png`: the
  reading sits in the left pane among its neighbours; the card on the right
  says only "15 other readings".
- With the two-engine rule, paragraph 2 of `ioh` has 2 readings instead of
  15, and paragraph 4 has 3. The readings come with each paragraph from
  `/transcripts/paras`, since a List row can't rely on the page's variables
  (xmlui-org/xmlui#3940).
- A first version offered the reading at the word under the caret. It
  worked, but meant clicking word by word, and a lone engine's readings
  ("parakeet heard nothing") were noise.
</details>

<details>
<summary><b>Alternatives</b></summary>

- **Tint, reorder or scroll the panel to the matching row.** It leaves the
  answer in the other pane. Scrolling would also need a `List`
  (`scrollToIndex`) in place of `Items`.
- **The reading under the caret only.** Tried and replaced (above).
- **A count on the card ("15 other readings").** Nothing to act on.
</details>

**Update 2026-12-05: Play uses the transcript's own times once timed.**
On a source timed by Word timing, a replacement reading plays by its
words' `t0`/`t1`, every reading is playable, and no cut is "crammed", so
the ⓘ dialog and the crammed hint don't appear. Insertions keep the
engines' times (they have no transcript words), and untimed sources keep
the old path; `/transcripts/cliptimes` serves both. Jon: "seems good!"
ioh after re-timing: 0 of 58 readings unplayable, 0 crammed. Not chosen:
removing the engine-time path, which would leave insertions unplayable.
`777859a`.

**Revisit when:** a reading only one engine heard turns out to be one we
needed.
