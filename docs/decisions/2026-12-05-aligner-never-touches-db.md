# The aligner never touches the database

Status: decided and adopted 2026-12-05 · revisit if the database moves to WAL or alignment moves out of the server process

**Question:** Word timing takes about 40 s per recording. How does it
read and write words without seeing stale words or blocking edits?

**Decision:** `time_words` snapshots the source's words, runs the aligner
(a subprocess that never opens the database) with no transaction open,
then writes every time back in one transaction under `TEXT_LOCK`, only if
the word ids and texts still match the snapshot. If an edit landed
meanwhile it retries once; if alignment fails, nothing is written. Jon
raised it from the Codex review: "there was something about SQLite
transactions."

<details><summary><b>Evidence</b></summary>

- Studio sets no journal mode, so its db is on SQLite's default rollback
  journal (`PRAGMA journal_mode` on the ioh-3 db: `delete`): a reader
  outside a writer's transaction sees the old state or waits.
- A harness on a copy of the ioh db: the stale-snapshot retry and the
  failure path both pass.
- `97db194`.
</details>

<details><summary><b>Alternatives</b></summary>

- **Aligner reads the db itself inside Transcribe's transaction.** It
  would see the old words, or none.
- **Hold one transaction through alignment.** Blocks every write for
  ~40 s.
</details>

**Revisit when:** the db switches to WAL, or alignment runs outside the
server process.
