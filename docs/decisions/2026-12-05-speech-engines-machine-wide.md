# Speech engines are machine-wide and installed from the app

Status: decided and adopted 2026-12-05 · revisit when a project needs a different version of an engine than another project uses

**Question:** Where do the speech engines (the whisper models, Parakeet,
Apple, Word timing (formerly cut edges), speaker ID) get set up, and do
they belong to a project?

**Decision:** Studio installs them itself: at New project, and midstream
from Settings › Speech engines. They're machine-wide files under
`~/.local/share`, shared by every project. Which whisper model transcribes
stays the existing Settings choice. Jon, 2026-12-05 (session `91dcecf5`):
"we had been using the full large whisper plus parakeet plus apple, those
are on another computer, nothing here tells me how to reconstruct. that
should happen at New Project time with settings that enable it to also
happen midstream."

<details>
<summary><b>Evidence</b></summary>

- `36279b2`: `SPEECH_ENGINES` in `serve_media.py` names each engine, what
  it's for, its size and how to install it. `GET /engines` lists their
  status and `POST /engines/install` queues installs, one at a time, with
  progress on `/events`. `components/SpeechEngines.xmlui` shows them in
  Settings. Jon, after using it: "looks good, just used it."
- `e819b4a`: New project's engine step. Opening or making a project
  restarts the server, so the install queue is saved to
  `projects/.engine-queue.json` and resumed at startup.
</details>

<details>
<summary><b>Alternatives</b></summary>

- **Set them up by hand from the README.** This left a new machine with no
  way to rebuild the setup another machine had. The README stays as the
  manual route and points to the panel first.
- **Engine settings per project.** Every project shares the same files, so
  a per-project setting would suggest a separation that doesn't exist. This
  was the agent's reasoning when the work was handed over; Jon didn't rule
  on it in his own words.
</details>

**Update 2026-12-05: Cut edges became Word timing.** Once the CTC model
times every word (`2026-12-05-forced-aligner-choice.md`), the engine with
id `ctc` is relabelled **Word timing**, and its text says what you lose
without it. One entry, not two: cut edges now come from the aligned
times, so nobody can want one without the other. It uses the same model
(`CTC_MODEL`), counts as installed only when its own venv imports its
packages (`2026-12-05-word-timing-own-venv.md`), and is offered for
podcasts only. Jon: "Let's not worry about screencasts for now." `61a312c`.

**Revisit when:** a project needs a different version of an engine than
another project uses.
