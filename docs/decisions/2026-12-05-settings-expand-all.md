# Studio's Settings gets Expand all, as Bram's does

Status: decided and adopted 2026-12-05

**Question:** Settings groups start collapsed (`beb5a445`), which hides
where a setting lives. How do you find one?

**Decision:** An **Expand all** switch at the top of Settings opens or
closes all six groups, using each group's own `expand()` / `collapse()`
(no DOM reaching). It's remembered per browser, following Bram's own
Settings (Bram `acc69719`). Podcast editing's summary line now names
paragraphs, so the paragraph settings can be found folded too. Jon: "I
don't know where that setting is because everything has collapsed, which
reminds me that in Bram itself we just added an expand all option to
settings just for this reason."

<details><summary><b>Evidence</b></summary>

- `980e478`.
</details>

<details><summary><b>Alternatives</b></summary>

- None weighed: Jon named the fix from Bram's precedent. (Recorded so a
  later session doesn't drop the switch as redundant with per-group
  folds.)
</details>
