# New project offers each speech engine as a choice, with an info dialog giving provenance

Status: decided and adopted 2026-12-05 · revisit when a genre's recommended set changes or an engine is added

**Question:** How does New project offer the speech engines? (Where they
live and who installs them: [Speech engines are machine-wide and installed
from the app](2026-12-05-speech-engines-machine-wide.md).)

**Decision:** One checkbox per engine the chosen genre uses, on the same
row as its description. The genre's recommended engines start ticked;
engines already installed show ticked and fixed; ones that can't run here
say why. Each has an ⓘ that says what the engine is for, gives its
provenance (license, who converted it) and links to its home pages.
Settings › Speech engines has the same ⓘ. Create installs the ticked ones
in the background.

Jon, 2026-12-05, on the first version: "it's a mess currently. we should
make each a choice, with a little-i modal explaining what the model is and
what you might want it, we should also tick a recommended subset." And on
the second: "checkboxes on same row as descriptions / Whisper was already
on the machine, indicate that / the modals should give model provenance
and link to their home pages, that applies to settings / speech engines
also."

<details>
<summary><b>Evidence</b></summary>

- `e819b4a`: each engine in `serve_media.py` carries `genres`,
  `defaultFor`, an about text, provenance and home-page links.
  `Main.xmlui` has the rows and the `engineInfo` dialog;
  `components/SpeechEngines.xmlui` has the same ⓘ per row.
- Recommended sets: podcast ticks large-v3-turbo, Parakeet, Apple, cut
  edges and speaker ID; screencast ticks small.en. large-v3 (3.1 GB, slow)
  is offered but unticked.
</details>

<details>
<summary><b>Alternatives</b></summary>

- **One switch that installs everything missing.** Its five-line label
  spilled over First source and the dialog's buttons, and it gave no
  choice.
- **Tick every engine.** That's all seven, 5.8 GB, for a podcast,
  including large-v3, which large-v3-turbo makes unnecessary by default.
</details>

**Revisit when:** a genre's recommended set changes or an engine is added.
