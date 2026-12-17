# ZULA – Project Audit (Phase 1)

Verified: 2026-12-17

## 1. Existing project state

| Item | Finding |
|---|---|
| GitHub repo `david35e-svg/zula` | Exists, public, created 2026-12-17, **empty** (size 0, no commits). |
| Local ZULA project | None found on C:, D:, E:, Desktop, Documents, Downloads. |
| Conclusion | Greenfield project. Nothing to preserve in the repo itself. |
| Project folder | `C:\ZULA` (git clone of the repo, branch `phase1-audit`). |

Because the project is genuinely empty, ZULA is built from scratch following the requested stack
(Electron + React + TypeScript + Vite / Python FastAPI / SQLite). No existing code was overwritten.

## 2. Firebase

The Firebase CLI is installed (`%APPDATA%\npm\firebase`). `firebase.json` files exist only in other
projects (`godmodetraveler-new`, `nexus`, `saladbox`, `sodom-gomorrah`). **No Firebase project for ZULA
was found.** Open question: which Firebase project ZULA should use and for what (optional cloud sync /
auth / project backup). ZULA is local-first; Firebase will be an optional adapter, never required.

## 3. Existing software on this machine (preserved)

### ComfyUI Portable – primary (`E:\ComfyUI_windows_portable_nvidia\ComfyUI_windows_portable`)
- ComfyUI **0.28.0**, embedded Python **3.13.12**, torch **2.13.0+cu130**, CUDA available.
- Pre-existing custom nodes: ComfyUI-Manager, ComfyUI_IPAdapter_plus, ComfyUI-InstantID,
  comfyui_instantid, comfyui-instantid-faceswap, ComfyUI-InstantIDUtils, ComfyUI-ForgeAPI-for-InstantID-workflow.
- Models present:
  | Folder | Model | Size |
  |---|---|---|
  | checkpoints | Juggernaut-XL_v9_RunDiffusionPhoto_v2 (SDXL) | 6.62 GB |
  | diffusion_models | flux1-schnell-Q5_K_S.gguf | 7.7 GB |
  | diffusion_models | z_image_turbo_bf16 | 11.46 GB |
  | text_encoders | qwen_3_4b | 7.49 GB |
  | loras | Flux_2-Turbo-LoRA | 2.57 GB |
  | loras | wan2.2 i2v lightx2v 4-step (high+low noise) | 2 × 1.14 GB |
  | vae | ae (Flux/Z-Image), wan_2.1_vae | 0.31 / 0.24 GB |
- Gaps found: the Flux GGUF model **could not load** before (ComfyUI-GGUF missing — now installed);
  Wan 2.2 LoRAs exist but **no Wan 2.2 base model** is present; Flux schnell needs a T5/CLIP encoder
  that is not present.

### Second copy (`C:\Users\user\Downloads\ComfyUI_windows_portable_nvidia`)
Incomplete (only `python_embeded` + `update`). Not used. Left untouched.

### `C:\Users\user\ComfyUI-Manager`
A loose clone of ComfyUI-Manager outside any ComfyUI install. Not used. Left untouched.

## 4. Changes made to ComfyUI (with user's instruction, 2026-12-17)

Backup before changes: `E:\ComfyUI_windows_portable_nvidia\zula_backups\2026-12-17_before_nodes\`
(`pip_freeze.txt`, `custom_nodes.txt`, `constraints.txt`). Torch, torchvision, torchaudio and numpy were
pinned with a constraints file and were **not changed**.

Installed custom nodes (shallow git clones, commit recorded):
| Node | Commit | License | Purpose |
|---|---|---|---|
| ComfyUI-VideoHelperSuite | 079c7ab | GPL-3.0 | Load/combine video, frames ↔ mp4 |
| ComfyUI-KJNodes | 01cec8f | GPL-3.0 | Video/batch utilities, Wan helpers |
| ComfyUI-Frame-Interpolation | 1dc610d | MIT | RIFE/FILM frame interpolation |
| ComfyUI-GGUF | 6ea2651 | Apache-2.0 | Load GGUF quantized models (needed for existing Flux GGUF) |
| rgthree-comfy | 274be26 | MIT | Workflow utilities |
| ComfyUI_essentials | 9d9f4be | MIT | Image/mask utilities (unmaintained since 2025-04) |
| ComfyUI-AnimateDiff-Evolved | 9257651 | Apache-2.0 | AnimateDiff video |
| ComfyUI-Advanced-ControlNet | 27a67fe | GPL-3.0 | Timestep/batch ControlNet for video |
| comfyui_controlnet_aux | 31f5a05 | Apache-2.0 | Pose/depth/edge preprocessors |

**Load test (2026-12-17):** ComfyUI started with all 9 new nodes, no import failures; `/object_info` exposes
1570 node classes including VHS_LoadVideo/VideoCombine, RIFE VFI, FILM VFI, UnetLoaderGGUF, CLIPLoaderGGUF,
ADE_AnimateDiffLoaderGen1, ACN_AdvancedControlNetApply, DWPreprocessor, DepthAnythingV2Preprocessor,
ImageResizeKJ, WanImageToVideo. `/models/unet_gguf` now lists the existing flux1-schnell GGUF.
First start appeared to hang ~2 min (matplotlib font-cache build); second start ~40 s.

Deliberate decisions:
- Frame-Interpolation `install.py` **not run**: it misdetects CUDA 13 and would install `cupy-wheel`.
  RIFE does not need CuPy; only some optional models do.
- Not installed: ComfyUI-Cine-con-IA (1 star), ComfyUI-Video-Nodes (0 stars) – too little adoption to trust
  without code review. WAS Node Suite, Impact/Inspire, LayerStyle, Florence2, BrushNet – not video-editing
  core; planned for Photo Restoration / Character phases.
- Side effect to watch: `opencv-python` (5.0), `opencv-python-headless` and `opencv-contrib-python` (5.1)
  are now all installed (pulled by albumentations and mediapipe). `cv2` imports as 5.1.0 with contrib modules.
  Pillow was upgraded 12.3 → 13.0. `pip check` reports no broken requirements.
- Pre-existing harmless warning: `distutils-precedence.pth` references a missing `_distutils_hack`.

Rollback: delete the 9 folders above from `custom_nodes`, then
`python_embeded\python.exe -s -m pip install -r zula_backups\...\pip_freeze.txt` is **not** reliable for
file:// wheels – prefer uninstalling the packages listed in the install log.

### Second round (user: "install everything needed, size doesn't matter", 2026-12-17)

Backup: `E:\ComfyUI_windows_portable_nvidia\zula_backups\2026-12-17_before_nodes2\` (pip freeze of 177
packages, node list, constraints, requirements, install log). Same torch/numpy constraints; after install
torch 2.13.0+cu130 (CUDA available), torchvision 0.28.0+cu130, numpy 2.5.1, cv2 5.1.0 – unchanged.
`pip check`: no broken requirements. All requirements/install.py files were read before running.

| Node | Commit | Purpose | Classes |
|---|---|---|---|
| ComfyUI-WanVideoWrapper (kijai) | a7439db | Wan 2.x video models | 147 |
| ComfyUI-LTXVideo (Lightricks) | ced6bad | LTX-Video | 55 |
| ComfyUI-MMAudio (kijai) | 8eaeb72 | Sound from video | 4 |
| ComfyUI-Impact-Pack / Subpack | cefd6ec / b4bf952 | Face/hand detailers, SEGS | 212 / 1 |
| ComfyUI-Inspire-Pack | **874b10b (pinned)** | Regional prompts, batch helpers | 104 |
| ComfyUI_LayerStyle | 653b30c | Compositing, masks, colour | 171 |
| was-node-suite-comfyui | 075a2d1 | General image/text/video utilities | 726 |
| ComfyUI-Easy-Use | f141539 | Simplified pipelines | 210 |
| ComfyUI-Florence2 (kijai) | 9ece3de | Captioning, detection, OCR | 4 |
| ComfyUI-segment-anything-2 (kijai) | 0c35fff | SAM2 video segmentation | 6 |
| ComfyUI-RMBG | 42fad6e | Background removal | 50 |
| ComfyUI-BrushNet | 505d8ef | Inpainting | 7 |
| ComfyUI-SUPIR (kijai) | 99d49e9 | Photo restoration/upscale | 10 |
| facerestore_cf | ff4d7a5 | CodeFormer/GFPGAN face restore | 3 |
| ComfyUI-DDColor (kijai) | 30d5b8e | Colourise B/W photos | 1 |
| ComfyUI-DepthAnythingV2 (kijai) | 5531878 | Depth maps | 2 |
| ComfyUI_UltimateSDUpscale (+submodule) | a5547db | Tiled upscale | 4 |
| ComfyUI-MultiGPU | 37a73fe | Offload/VRAM management | 70 |
| ComfyUI-Crystools | 2f18256 | Resource monitor, metadata | 29 |
| ComfyUI-Custom-Scripts | 609f3af | UI helpers | 13 |
| comfyui-tooling-nodes (Acly) | c98cd88 | API-friendly load/send nodes for ZULA | 30 |

Impact install scripts ran and downloaded 481 MB of small detection models (sam_vit_b 358 MB,
face_yolov8m 50 MB, hand_yolov8s 21 MB, person_yolov8m-seg 52 MB) into `models\sams` and `models\ultralytics`.

**Load test:** 0 import failures; `/object_info` = **3429 node classes** (was 1570).
- Inspire-Pack HEAD (508e97d, 2026-11-30) imports `AttentionTensorContainer`, which this ComfyUI core
  (700821e, 2026-07-15) lacks. Pinned to the previous commit 874b10b instead of updating ComfyUI core
  (core update needs user approval). Updating the core later allows moving Inspire back to HEAD.
- KJNodes logs `PatchTritonVAE requires triton` – only that optional node is affected; triton-windows not installed.
- New packages of note: ultralytics (AGPL-3.0 – fine locally, matters if ZULA is distributed commercially),
  spacy/stanza/argostranslate (pulled by tooling-nodes), pytorch-lightning, open-clip-torch.
- No large video models downloaded: Wan/LTX/MMAudio/SUPIR weights are still needed (listed separately with sizes).

### ComfyUI core update and triton (user: "fix everything you suggested", 2026-12-17)
- Core 700821e (2026-07-15) → **v0.49.2** (latest stable tag, not master). Backup branch `zula-before-update`,
  pip freeze in `zula_backups\2026-12-17_before_core_update`. requirements.txt installed with the same torch/numpy
  constraints: only ComfyUI's own packages changed (frontend 1.61.21, workflow templates, comfy-kitchen 0.2.44,
  comfy-aimdo 0.6.2). torch 2.13.0+cu130 unchanged.
- Inspire-Pack moved back from the pinned 874b10b to its latest commit (8c0469b) – now loads (117 classes).
- triton-windows 3.9.0.post30 installed after adding `include\`/`libs\` for Python 3.13 to `python_embeded`.
  KJNodes PatchTritonVAE, RMBG SAM3 and comfy-kitchen's triton backend now load.
- Load test: 0 import failures, **3819 node classes**. SDXL generation through ZULA verified on the new core.
- Still logged, harmless: AnimateDiff "No motion models found" (no AnimateDiff motion model downloaded).

## 5. Dev tooling

| Tool | Status |
|---|---|
| Node.js | v24.20.0 |
| Python (system) | 3.14.6 (ZULA backend will use its own venv; 3.12/3.13 preferred for AI libs) |
| git | installed |
| gh CLI | 2.106.1, **not logged in** |
| FFmpeg | Was missing → installed 9.1 (Gyan full build) via winget on 2026-12-17; ffprobe OK; NVENC h264 encode tested OK |
| Firebase CLI | installed |

## 6. Missing for milestone 1
Everything in the app itself: desktop shell, backend, DB, ComfyUI bridge, UI. FFmpeg on PATH. gh login
(for repo intelligence beyond 60 API calls/hour).
