# Speech recognition, forced alignment, and edit boundaries

The central distinction for Bram Studio is between **recognizing what was said and determining precisely when it was said.** These are different computational problems.

## Forced alignment

A speech recognizer takes audio and produces text. A forced aligner takes both audio and existing text and produces timestamps.

```mermaid
flowchart LR
    A[Audio] --> R[Speech recognizer]
    R --> T[Transcript]
    A --> F[Forced aligner]
    T --> F
    F --> W[Timestamped words]
```

The term *forced* means that the algorithm is constrained to match the supplied sequence of words or tokens. It cannot freely substitute different words as a recognizer can.

For example, an alignment might look like this:

```text
Time (s)  0.0       0.5       1.0       1.5       2.0
          |---------|---------|---------|---------|
Words     [ This ]    [ actually ]   [ works     ]
```

This is particularly valuable for transcript-driven audio and video editing, where linguistic accuracy and temporal precision are independently important.

## How a CTC model hears: one guess every 40 ms

The speech model Studio uses for timing (NeMo conformer-small, in `align.py`) listens to the audio in slices of 40 milliseconds. For each slice it answers one question:

> Does a new piece of a word start here, and which piece? Or is there nothing new?

**What a "piece" is.** The model can't have one answer per English word: there are too many, and names like "Udell" would never be on the list. Answering letter by letter would work for any word but is slow and error-prone. So it uses a fixed list of 1,025 answers in between: common whole words, and the fragments everything else is built from. Its own list, applied to some words from Studio's recordings:

| Word | Pieces |
|---|---|
| the | `▁the` |
| product | `▁product` |
| um | `▁um` |
| cloud | `▁c` `lo` `u` `d` |
| clouds | `▁c` `lo` `u` `d` `s` |
| podcast | `▁po` `d` `ca` `s` `t` |
| Udell | `▁u` `de` `ll` |
| Identerati | `▁i` `de` `nt` `er` `at` `i` |

*(Splits made by taking the longest matching piece from the list each time; the model's own split of "clouds", in the next table, is the same.)*

Frequent words get one piece of their own; anything else is spelled from several. Any word can be spelled this way, including names the model has never heard.

**What `▁` means.** A piece that begins with `▁` starts a new word; a piece without it continues the current one. That is how a string of pieces divides into words: `▁c` `lo` `u` `d` `s` `▁product` is two words, "clouds product", because only `▁c` and `▁product` carry the mark.

**What the blank is.** The model must give an answer for every slice, but a new piece doesn't begin in most of them: the speaker is still in the middle of a sound, between sounds, or silent. For those slices the answer is the **blank**, meaning "nothing new starts here". It is the 1,025th entry in the list.

Here is what the model actually says, slice by slice, in paragraph 4 of the `ioh` recording, where the speaker says "Google Cloud's product":

| Time (s) | Model's answer | Confidence |
|---|---|---|
| 148.72 | `g` | 0.98 |
| 148.76 | blank | 1.00 |
| 148.80 | `le` | 0.99 |
| 148.84–148.92 | blank | 1.00 |
| **148.96** | **`▁c`** (a new word starts) | 0.91 |
| 149.00 | `lo` | 0.93 |
| 149.04–149.08 | blank | 0.85–1.00 |
| 149.12 | `u` | 0.97 |
| 149.16 | blank | 0.96 |
| 149.20 | `d` | 0.96 |
| 149.24–149.28 | blank | 0.74 |
| 149.32 | `s` | 0.96 |
| 149.36 | blank | 0.99 |
| **149.40** | **`▁product`** (the next word) | 0.98 |

Two things come out of this table:

- **The text.** Read the pieces in order and drop the blanks: `▁c` `lo` `u` `d` `s` → "clouds".
- **The times.** Each piece is announced in the slice where its sound occurs, so "clouds" starts at 148.96 s and its last piece is at 149.32 s. For comparison, whisper put "Clouds" at 141.26 s, with no length at all: more than seven seconds early.

Most slices are blank. A piece is announced once, briefly; the blanks fill the time while a sound continues, between sounds, and in silence. So **a blank means "nothing new", not "silence"**: the blanks at 148.84–148.92 s sit between "Google" and "Clouds", not in a pause.

**Where the name comes from.** CTC (Connectionist Temporal Classification) is how such a model is trained. It learns from hours of audio paired with ordinary transcripts that carry no times at all. CTC is the method that lets it work out for itself which slices go with which pieces. The timing is therefore a by-product, but it comes straight from the sound, one slice at a time.

Whisper works differently: it writes its text the way a language model writes text, and estimates the times afterwards. That is why its word times drift (on Studio's recordings, a median of 0.23–0.45 s early, and 10–17% of words more than a second off).

## Viterbi algorithm: fitting the known words to the slices

A recognizer takes the model's best guess in each slice. A forced aligner already knows the words ("Google Cloud's product") and asks instead:

> Given the model's answers for every slice, what is the most probable way to lay these pieces, in this order, across the slices?

Every piece must land in some slice, in order, with blanks between; the aligner chooses where. Even where the model's own best guess is wrong (a mumbled word, a name it can't spell), the known pieces still have to go somewhere, and they go where the sound fits them best. So every word gets a time, including fillers and names.

The search uses the **Viterbi algorithm**, named after Andrew Viterbi, who introduced it in 1967: a general dynamic-programming method for finding the most probable sequence of states through a probabilistic system.

```mermaid
flowchart LR
    subgraph T1[Frame 1]
      A1((c))
      B1((blank))
    end
    subgraph T2[Frame 2]
      A2((c))
      B2((blank))
      C2((a))
    end
    subgraph T3[Frame 3]
      A3((c))
      B3((blank))
      C3((a))
    end
    subgraph T4[Frame 4]
      C4((a))
      D4((t))
    end
    A1 ==> A2
    A1 -.-> B2
    A1 -.-> C2
    B1 -.-> A2
    B1 -.-> B2
    A2 -.-> A3
    A2 -.-> B3
    A2 ==> C3
    B2 -.-> C3
    C2 -.-> C3
    C3 -.-> C4
    C3 ==> D4
    B3 -.-> C4
    B3 -.-> D4
```

*Conceptual excerpt from an alignment search for "cat". Thick arrows illustrate one selected path; the full CTC state graph distinguishes blank states by their positions in the transcript.*

The algorithm avoids evaluating every possible alignment by keeping only the best partial path into each state as it moves from slice to slice. The cost grows with the number of slices times the number of pieces, so long recordings are aligned a stretch at a time.

## The models and toolkits

| Term | Meaning |
|---|---|
| **[Whisper](https://github.com/openai/whisper)** | OpenAI's general-purpose speech recognition model. Uses an encoder-decoder transformer architecture rather than CTC. Studio runs it through [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (`whisper-cli`, large-v3-turbo); its word times are whisper.cpp's token timestamps, not an alignment. |
| **[Parakeet](https://github.com/NVIDIA/NeMo)** | NVIDIA's family of speech recognition models, designed for fast, accurate transcription. Includes CTC, transducer and TDT variants. Studio runs Parakeet TDT 0.6B v3 as a second opinion. |
| **[Apple Speech](https://developer.apple.com/documentation/speech)** | Apple's native speech recognition framework. Studio uses its SpeechAnalyzer (macOS 26 and later), which gives a time for each word. |
| **[Montreal Forced Aligner](https://github.com/MontrealCorpusTools/Montreal-Forced-Aligner) (MFA)** | A forced aligner built on Kaldi, using pronunciation dictionaries and acoustic models of speech sounds. sherpa-onnx's forced aligner runs MFA's English acoustic models. |
| **[MMS](https://github.com/facebookresearch/fairseq/tree/main/examples/mms)** | Massively Multilingual Speech, Meta's project supporting speech recognition across more than 1,000 languages. Its CTC models can be used for forced alignment. |
| **[NeMo](https://github.com/NVIDIA/NeMo)** | Neural Modules, NVIDIA's toolkit for building and deploying neural models. Includes a forced alignment system. |
| **[Kaldi](https://kaldi-asr.org/)** | Foundational open-source speech recognition toolkit providing feature extraction, acoustic modeling and decoding. |
| **[sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx)** | A portable inference toolkit for running speech models locally. Studio uses it for Parakeet, for `align.py`'s CTC model, and for speaker voiceprints. Since version 2.0.2 it also includes a forced aligner (`ForcedAligner`). |
| **[kaldi_native_fbank](https://github.com/csukuangfj/kaldi-native-fbank)** | A standalone signal processing library that transforms audio into acoustic features consumed by compatible models. |

## Feature extraction

Speech models often consume a compact representation of the acoustic signal rather than raw audio samples.

```mermaid
flowchart LR
    A[Raw waveform] --> B[Short overlapping frames]
    B --> C[Frequency spectrum]
    C --> D[Mel filterbank energies]
    D --> E[Log energies]
    E --> F[Speech model]
```

A **filterbank** divides the frequency spectrum into bands. The **Mel scale** spaces those bands to approximate human perception of pitch. Taking the logarithm of their energy compresses the dynamic range.

This is what `kaldi_native_fbank` computes, every 10 ms; the CTC model above then combines four of those frames into each 40 ms slice. It is deterministic signal processing, not AI inference.

## Measuring word timing without a hand-labeled reference

Studio's recordings have no hand-labeled word times, so timing accuracy is triangulated from evidence that doesn't depend on the method being measured.

| Measurement | Where it comes from | What it tests |
|---|---|---|
| Apple/Parakeet consensus | `opinion-apple.json`, `opinion-parakeet.json` in a source's transcript folder | Agreement between two unrelated engines' word times |
| Words landing in silence | `silences.json` (ffmpeg silencedetect) | Whether the times contradict the sound |
| Distance from CTC cut points | the `word_edges` table, written by `align.py` | Whether word starts agree with a CTC model's slices |
| Alignment confidence | the aligner's per-word score | Whether the supplied transcript plausibly matches the audio there |

There is a methodological caveat: consensus is not ground truth. Two recognizers can share similar timing biases. And evidence counts only if it is independent of the thing measured: a CTC forced aligner built on `align.py`'s model will agree with `word_edges` because it *is* the same model, so that agreement proves nothing. An aligner built on different models (MFA's, for example) can be checked against `word_edges` fairly.

## The architectural implication for Studio

The emerging architecture separates three responsibilities:

```mermaid
flowchart TD
    A[Audio] --> B["Transcription: determine what was said"]
    B --> C["Forced alignment: determine when each word was said"]
    A --> C
    C --> D["Edit boundary selection: determine where to safely cut"]
    A --> D
    B -.- E[Whisper / Parakeet / Apple]
    C -.- F["sherpa-onnx (MFA models) / MMS / NeMo"]
    D -.- G[Word boundaries / silence / acoustic evidence]
```

These need not be performed by the same model.

The most compelling implication for Studio is that **forced alignment could enable a stable, editable transcript whose relationship to the underlying media can be recomputed independently of transcription.** Correcting a misrecognized word need not entail retranscribing the recording.

One further distinction worth preserving: the most accurate word timestamp is not necessarily the best edit point. The latter may lie slightly before or after the word, depending on breathing, coarticulation (the way adjacent speech sounds influence each other) and surrounding silence. That is the job `align.py` does today for cuts: it places each cut edge at the quietest 10 ms between the last kept word and the first cut one.
