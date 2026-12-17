# ZULA – License Audit

Verified 2026-12-17 from the GitHub API + known model-weight licenses. Not legal advice; re-check before any commercial release.

## Integration rule
ZULA's own code stays under a license of the owner's choosing. GPL/AGPL projects are used **only as separate
processes** (HTTP API, CLI subprocess, "open in app"), never linked or copied into ZULA's source.

## Code licenses
| License | Repos | How ZULA uses them |
|---|---|---|
| MIT / BSD / ISC / Apache-2.0 | slidev, reveal.js, motion-canvas, PptxGenJS, editly, fabric.js, konva, Real-ESRGAN, rnnoise, librosa, spleeter, GGUF, AnimateDiff-Evolved, controlnet_aux, BrushNet, rgthree, essentials, Frame-Interpolation, Florence2, LayerStyle, WAS, faster-whisper, DeepFilterNet, Qwen3-TTS, Kokoro, OpenVoice | May be bundled as libraries with attribution (NOTICE file). |
| GPL-2.0 / GPL-3.0 | ComfyUI, ComfyUI-Manager, KJNodes, VideoHelperSuite, Advanced-ControlNet, IPAdapter_plus, Impact/Inspire Pack, Kdenlive, Shotcut, Krita, darktable, RawTherapee, LMMS, LosslessCut, qtractor, Sonic Visualiser, Piper (piper1-gpl), FFmpeg full build | Separate process only. FFmpeg gyan "full" build is GPL – fine as external tool; if ZULA ever redistributes FFmpeg, ship an LGPL build. |
| AGPL-3.0 | Upscayl, Essentia, Castopod, Zrythm | Avoid embedding. Castopod only as a remote server via API. |
| Custom | **Remotion** (free for individuals / ≤3-person orgs, company license otherwise) | OK for the owner's personal use. |
| NOASSERTION (needs manual read) | GIMP, OpenShot, Audacity, Ardour, Mixxx, Tenacity, FFmpeg, konva, CodeFormer, GFPGAN, UVR | Mostly GPL apps (external only). konva = MIT. |

## Model-weight licenses that restrict use
| Model | License | Impact |
|---|---|---|
| CodeFormer | S-Lab License 1.0 – **non-commercial** | Personal films OK; flag in UI for commercial projects. |
| F5-TTS base | CC-BY-NC-4.0 – **non-commercial** | Same. |
| Fish Speech | CC-BY-NC-SA – **non-commercial** | Same. |
| XTTS-v2 (Coqui) | Coqui Public Model License – **non-commercial** | Same; also no Hebrew. |
| pyannote models | MIT but **gated** (accept terms on Hugging Face) | Needs user's HF token. |
| Flux.1 schnell | Apache-2.0 | OK. |
| Flux.1 dev | FLUX.1-dev non-commercial license | Outputs usable, but check terms. |
| Wan 2.1/2.2 | Apache-2.0 | OK. |
| Juggernaut XL | CreativeML Open RAIL++-M (SDXL) | OK with use restrictions. |
| Z-Image Turbo | Apache-2.0 (verify on model card) | OK. |

Every ZULA asset will carry a `license` + `source` field so the export screen can warn when a project mixes in non-commercial assets.
