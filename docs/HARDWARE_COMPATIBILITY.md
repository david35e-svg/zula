# ZULA – Hardware Compatibility

Detected 2026-12-17 (nvidia-smi, WMI). **Note: the GPU is an RTX 3070, not the RTX 3060 mentioned in the brief.**

| Component | Detected |
|---|---|
| GPU | NVIDIA GeForce RTX 3070, **8 GB VRAM**, driver 621.47 |
| CUDA (ComfyUI torch) | 13.0, available |
| CPU | Intel Core i7-10700 @ 2.90 GHz (8C/16T) |
| RAM | 32 GB |
| Disk C: | 488 GB free |
| Disk D: | 1440 GB free |
| Disk E: | 1607 GB free (ComfyUI lives here) |
| OS | Windows 11 Pro |

## What 8 GB VRAM means

| Workload | Local? | Notes |
|---|---|---|
| SDXL (Juggernaut XL) 1024² | ✅ Comfortable | Best first workflow. |
| Z-Image Turbo bf16 (11.5 GB file) | ⚠️ With offload | ComfyUI streams weights to RAM; 32 GB RAM makes this work, slower. An fp8 version would fit better. |
| Flux schnell GGUF Q5 | ⚠️ | Needs ComfyUI-GGUF (installed) + T5/CLIP text encoders (missing). |
| Wan 2.2 image-to-video 14B | ⚠️ GGUF Q4 + lightx2v 4-step LoRA only | Base model missing. Expect ~480p, short clips, minutes per clip. 720p → Cloud. |
| Wan 2.2 5B (TI2V) | ✅ likely | Smaller model, fits with offload. |
| AnimateDiff (SD1.5) | ✅ | |
| RIFE frame interpolation | ✅ | |
| Real-ESRGAN / GFPGAN / CodeFormer | ✅ | |
| Whisper large-v3 (faster-whisper int8) | ✅ | ~3 GB VRAM. |
| TTS (F5, CosyVoice, Kokoro, Piper) | ✅ | Must not run concurrently with ComfyUI video jobs. |

## Profiles (auto-selected from detected VRAM)

| Profile | Rule |
|---|---|
| Local Lite | < 8 GB VRAM: SD1.5/SDXL-lite, GGUF Q4, 512–768 px, sequential only |
| Local Balanced | 8–12 GB (**this machine**): SDXL, Z-Image w/ offload, Wan GGUF Q4 480p |
| Local Cinema | ≥ 16 GB: Wan 14B fp8 720p, Flux dev fp8 |
| Cloud Production | Heavy jobs sent to a remote GPU after cost estimate + approval |
| Hybrid | Images/audio local, long/high-res video in the cloud |

Rule: only one GPU-heavy engine at a time (ComfyUI or TTS/STT). The job queue serializes GPU jobs and
asks ComfyUI to free memory (`POST /free`) between engines.
