# ZULA – Hebrew Speech Evaluation

Status 2026-12-17: **no engine has been tested yet.** The table shows documentation-level claims only. No
engine becomes the default until it passes the test suite below on this machine.

## Candidate status (from documentation, unverified)
| Engine | Hebrew | Local on 8 GB | License | Next step |
|---|---|---|---|---|
| faster-whisper large-v3 (STT) | Yes (official Whisper language) | Yes (~3 GB int8) | MIT | First STT integration. |
| ivrit-ai Whisper fine-tunes (STT) | Hebrew-specialized | Yes | check model card | Compare WER vs large-v3. |
| Piper | No official Hebrew voice known | CPU | GPL | Check voice list. |
| F5-TTS | Community Hebrew fine-tunes may exist | Yes | NC weights | Test if a fine-tune exists. |
| Qwen3-TTS | Verify language list | Likely | Apache-2.0 | Read model card. |
| XTTS-v2, CosyVoice, GPT-SoVITS, Kokoro, Bark, Parler, StyleTTS2 | Not listed | – | – | Not candidates for Hebrew. |
| Cloud providers (e.g. Azure Neural he-IL, Google he-IL, ElevenLabs multilingual) | Yes | Cloud | paid | Adapter + cost approval. Likely the quality baseline. |

Realistic expectation: today the best natural Israeli-Hebrew narration is most likely a **cloud** voice; local
open-source Hebrew TTS must prove itself in the tests.

## Test suite (to run per engine)
Fixed script `tests/hebrew/` covering: plain narration, emotional birthday speech, numbers/dates/currency
("ב-17 בדצמבר 2026, 1,250 ₪"), abbreviations (צה"ל, ד"ר), mixed Hebrew/English ("פתחנו את ZULA ב-Windows"),
proper names, a 3-minute long-form paragraph, and nikud vs no-nikud. Scoring: naturalness, pronunciation,
intelligibility, accent, rhythm (1–5, by the user), plus automatic round-trip WER via faster-whisper.
