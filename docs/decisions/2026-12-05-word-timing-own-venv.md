# Word timing runs in its own Python 3.14 venv

Status: decided and adopted 2026-12-05 · revisit when onnxruntime ships cp315 wheels

**Question:** The aligner needs `onnxruntime`, which has no wheels for
the speech-tools venv's Python 3.15. Where does it run?

**Decision:** In a venv of its own, `~/.local/share/bram-studio/venv-align`
(`ALIGN_PYTHON` in `serve_media.py`), on Homebrew's `python3.14`, with
onnxruntime, kaldi-native-fbank and numpy. Word timing's **Install**
makes it (installing `python@3.14` with brew if missing). Jon chose
"Separate 3.14 venv (Recommended)".

<details><summary><b>Evidence</b></summary>

- onnxruntime 1.32.0 publishes cp312–cp314 wheels only (`pip download`,
  macOS arm64).
- sherpa-onnx 2.0.3 bundles onnxruntime but exposes no CTC frame scores;
  its `ForcedAligner` is MFA only.
- `61a312c`.
</details>

<details><summary><b>Alternatives</b></summary>

- **Move the whole speech-tools venv to 3.14.** Moves the server's
  Python too, for one engine's sake.
- **Drive sherpa-onnx's bundled onnxruntime through ctypes.** Fragile,
  undocumented.
- **Wait for cp315 wheels.** Blocks the feature on someone else's release.
</details>

**Revisit when:** onnxruntime ships cp315 wheels: fold the aligner back
into the speech-tools venv and drop `venv-align`.
