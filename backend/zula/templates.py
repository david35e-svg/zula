"""Generation templates: tested ComfyUI API-format workflows with a small, validated parameter surface.

Each template declares the model files it needs (folder, filename), so the UI can show what is missing
instead of failing inside ComfyUI. `build()` returns the API workflow; `samplers` lists the sampler node ids
(used to turn ComfyUI progress events into one overall percentage); `input_image` names the LoadImage node
that receives an uploaded start image.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable

NEG_VIDEO = ("blurry, low quality, distorted, deformed, watermark, text, subtitles, static, overexposed, "
             "jpeg artifacts, ugly, extra fingers, bad hands, bad face")
NEG_IMAGE = "blurry, low quality, deformed, watermark, text, jpeg artifacts, ugly, bad anatomy, extra fingers"


@dataclass
class Template:
    id: str
    kind: str  # image | video
    title_he: str
    title_en: str
    desc_he: str
    desc_en: str
    models: list[tuple[str, str]]
    defaults: dict
    limits: dict  # param -> (min, max)
    build: Callable[[dict], dict]
    samplers: list[str]
    input_image: str | None = None
    est_he: str = ""
    est_en: str = ""
    tags: list[str] = field(default_factory=list)

    def public(self) -> dict:
        return {"id": self.id, "kind": self.kind, "title": {"he": self.title_he, "en": self.title_en},
                "description": {"he": self.desc_he, "en": self.desc_en}, "estimate": {"he": self.est_he, "en": self.est_en},
                "models": [{"folder": f, "name": n} for f, n in self.models], "defaults": self.defaults,
                "limits": {k: list(v) for k, v in self.limits.items()}, "needs_image": self.input_image is not None}


def _video_out(images_ref: list, prefix: str, fps: int) -> dict:
    return {"class_type": "VHS_VideoCombine", "inputs": {
        "images": images_ref, "frame_rate": fps, "loop_count": 0, "filename_prefix": prefix,
        "format": "video/h264-mp4", "pingpong": False, "save_output": True}}


def _text(clip: list, text: str) -> dict:
    return {"class_type": "CLIPTextEncode", "inputs": {"clip": clip, "text": text}}


# ---------- SDXL image (Juggernaut XL, already installed) ----------

def _sdxl(p: dict) -> dict:
    return {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "Juggernaut-XL_v9_RunDiffusionPhoto_v2.safetensors"}},
        "2": _text(["1", 1], p["prompt"]),
        "3": _text(["1", 1], p["negative"]),
        "4": {"class_type": "EmptyLatentImage", "inputs": {"width": p["width"], "height": p["height"], "batch_size": 1}},
        "5": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "seed": p["seed"], "steps": p["steps"], "cfg": 5.0,
              "sampler_name": "dpmpp_2m", "scheduler": "karras", "positive": ["2", 0], "negative": ["3", 0],
              "latent_image": ["4", 0], "denoise": 1.0}},
        "6": {"class_type": "VAEDecode", "inputs": {"samples": ["5", 0], "vae": ["1", 2]}},
        "7": {"class_type": "SaveImage", "inputs": {"images": ["6", 0], "filename_prefix": "zula/sdxl"}},
    }


# ---------- Wan 2.2 TI2V 5B (text→video and image→video) ----------

def _wan5b(p: dict, with_image: bool) -> dict:
    wf = {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "wan2.2_ti2v_5B_fp16.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "wan2.2_vae.safetensors"}},
        "4": _text(["2", 0], p["prompt"]),
        "5": _text(["2", 0], p["negative"]),
        "6": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["1", 0], "shift": 8.0}},
        "7": {"class_type": "Wan22ImageToVideoLatent", "inputs": {"vae": ["3", 0], "width": p["width"], "height": p["height"],
              "length": p["frames"], "batch_size": 1}},
        "8": {"class_type": "KSampler", "inputs": {"model": ["6", 0], "seed": p["seed"], "steps": p["steps"], "cfg": 5.0,
              "sampler_name": "uni_pc", "scheduler": "simple", "positive": ["4", 0], "negative": ["5", 0],
              "latent_image": ["7", 0], "denoise": 1.0}},
        "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
        "10": _video_out(["9", 0], "zula/wan22_5b", 24),
    }
    if with_image:
        wf["11"] = {"class_type": "LoadImage", "inputs": {"image": p["image"]}}
        wf["7"]["inputs"]["start_image"] = ["11", 0]
    return wf


# ---------- Wan 2.2 A14B GGUF with the lightx2v 4-step LoRAs (high-noise → low-noise) ----------

def _wan14b(p: dict, mode: str) -> dict:
    kind = "I2V" if mode == "i2v" else "T2V"
    lora = {"i2v": ("wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors", "wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors"),
            "t2v": ("wan2.2_t2v_lightx2v_4steps_lora_v1.1_high_noise.safetensors", "wan2.2_t2v_lightx2v_4steps_lora_v1.1_low_noise.safetensors")}[mode]
    steps, split = p["steps"], max(1, p["steps"] // 2)
    wf = {
        "1": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": f"Wan2.2-{kind}-A14B-HighNoise-Q5_K_M.gguf"}},
        "2": {"class_type": "UnetLoaderGGUF", "inputs": {"unet_name": f"Wan2.2-{kind}-A14B-LowNoise-Q5_K_M.gguf"}},
        "3": {"class_type": "LoraLoaderModelOnly", "inputs": {"model": ["1", 0], "lora_name": lora[0], "strength_model": 1.0}},
        "4": {"class_type": "LoraLoaderModelOnly", "inputs": {"model": ["2", 0], "lora_name": lora[1], "strength_model": 1.0}},
        "5": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["3", 0], "shift": 5.0}},
        "6": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["4", 0], "shift": 5.0}},
        "7": {"class_type": "CLIPLoader", "inputs": {"clip_name": "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan"}},
        "8": {"class_type": "VAELoader", "inputs": {"vae_name": "wan_2.1_vae.safetensors"}},
        "9": _text(["7", 0], p["prompt"]),
        "10": _text(["7", 0], p["negative"]),
        "13": {"class_type": "KSamplerAdvanced", "inputs": {"model": ["5", 0], "add_noise": "enable", "noise_seed": p["seed"],
               "steps": steps, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "positive": None, "negative": None,
               "latent_image": None, "start_at_step": 0, "end_at_step": split, "return_with_leftover_noise": "enable"}},
        "14": {"class_type": "KSamplerAdvanced", "inputs": {"model": ["6", 0], "add_noise": "disable", "noise_seed": p["seed"],
               "steps": steps, "cfg": 1.0, "sampler_name": "euler", "scheduler": "simple", "positive": None, "negative": None,
               "latent_image": ["13", 0], "start_at_step": split, "end_at_step": 10000, "return_with_leftover_noise": "disable"}},
        "15": {"class_type": "VAEDecode", "inputs": {"samples": ["14", 0], "vae": ["8", 0]}},
        "16": _video_out(["15", 0], f"zula/wan22_14b_{mode}", 16),
    }
    if mode == "i2v":
        wf["11"] = {"class_type": "LoadImage", "inputs": {"image": p["image"]}}
        wf["12"] = {"class_type": "WanImageToVideo", "inputs": {"positive": ["9", 0], "negative": ["10", 0], "vae": ["8", 0],
                    "width": p["width"], "height": p["height"], "length": p["frames"], "batch_size": 1, "start_image": ["11", 0]}}
        pos, neg, lat = ["12", 0], ["12", 1], ["12", 2]
    else:
        wf["12"] = {"class_type": "EmptyHunyuanLatentVideo", "inputs": {"width": p["width"], "height": p["height"],
                    "length": p["frames"], "batch_size": 1}}
        pos, neg, lat = ["9", 0], ["10", 0], ["12", 0]
    for n in ("13", "14"):
        wf[n]["inputs"]["positive"], wf[n]["inputs"]["negative"] = pos, neg
    wf["13"]["inputs"]["latent_image"] = lat
    return wf


_IMG_LIMITS = {"width": (512, 1536), "height": (512, 1536), "steps": (8, 60)}
_VID_LIMITS = {"width": (320, 1280), "height": (320, 1280), "frames": (9, 121), "steps": (4, 40)}

TEMPLATES: dict[str, Template] = {t.id: t for t in [
    Template("sdxl_image", "image", "תמונה – SDXL (Juggernaut)", "Image – SDXL (Juggernaut)",
             "תמונה פוטוריאליסטית מטקסט. המודל כבר מותקן.", "Photoreal image from text. Model already installed.",
             [("checkpoints", "Juggernaut-XL_v9_RunDiffusionPhoto_v2.safetensors")],
             {"negative": NEG_IMAGE, "width": 1024, "height": 1024, "steps": 30}, _IMG_LIMITS, _sdxl, ["5"],
             est_he="כ-30 שניות", est_en="about 30 s"),
    Template("wan22_5b_t2v", "video", "וידאו מטקסט – Wan 2.2 5B", "Text to video – Wan 2.2 5B",
             "המודל המהיר ביותר מקומית. עד 5 שניות.", "Fastest local video model. Up to 5 s.",
             [("diffusion_models", "wan2.2_ti2v_5B_fp16.safetensors"), ("text_encoders", "umt5_xxl_fp8_e4m3fn_scaled.safetensors"),
              ("vae", "wan2.2_vae.safetensors")],
             {"negative": NEG_VIDEO, "width": 832, "height": 480, "frames": 49, "steps": 20}, _VID_LIMITS,
             lambda p: _wan5b(p, False), ["8"], est_he="כמה דקות", est_en="a few minutes"),
    Template("wan22_5b_i2v", "video", "תמונה לווידאו – Wan 2.2 5B", "Image to video – Wan 2.2 5B",
             "מנפיש תמונה שתעלו.", "Animates an image you upload.",
             [("diffusion_models", "wan2.2_ti2v_5B_fp16.safetensors"), ("text_encoders", "umt5_xxl_fp8_e4m3fn_scaled.safetensors"),
              ("vae", "wan2.2_vae.safetensors")],
             {"negative": NEG_VIDEO, "width": 832, "height": 480, "frames": 49, "steps": 20}, _VID_LIMITS,
             lambda p: _wan5b(p, True), ["8"], input_image="11", est_he="כמה דקות", est_en="a few minutes"),
    Template("wan22_14b_i2v", "video", "תמונה לווידאו – Wan 2.2 14B מהיר", "Image to video – Wan 2.2 14B fast",
             "איכות גבוהה, 4 צעדים עם LoRA של lightx2v.", "High quality, 4 steps with the lightx2v LoRA.",
             [("diffusion_models", "Wan2.2-I2V-A14B-HighNoise-Q5_K_M.gguf"), ("diffusion_models", "Wan2.2-I2V-A14B-LowNoise-Q5_K_M.gguf"),
              ("loras", "wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors"),
              ("loras", "wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors"),
              ("text_encoders", "umt5_xxl_fp8_e4m3fn_scaled.safetensors"), ("vae", "wan_2.1_vae.safetensors")],
             {"negative": NEG_VIDEO, "width": 832, "height": 480, "frames": 49, "steps": 4}, _VID_LIMITS,
             lambda p: _wan14b(p, "i2v"), ["13", "14"], input_image="11", est_he="כמה דקות", est_en="a few minutes"),
    Template("wan22_14b_t2v", "video", "וידאו מטקסט – Wan 2.2 14B מהיר", "Text to video – Wan 2.2 14B fast",
             "איכות גבוהה, 4 צעדים עם LoRA של lightx2v.", "High quality, 4 steps with the lightx2v LoRA.",
             [("diffusion_models", "Wan2.2-T2V-A14B-HighNoise-Q5_K_M.gguf"), ("diffusion_models", "Wan2.2-T2V-A14B-LowNoise-Q5_K_M.gguf"),
              ("loras", "wan2.2_t2v_lightx2v_4steps_lora_v1.1_high_noise.safetensors"),
              ("loras", "wan2.2_t2v_lightx2v_4steps_lora_v1.1_low_noise.safetensors"),
              ("text_encoders", "umt5_xxl_fp8_e4m3fn_scaled.safetensors"), ("vae", "wan_2.1_vae.safetensors")],
             {"negative": NEG_VIDEO, "width": 832, "height": 480, "frames": 49, "steps": 4}, _VID_LIMITS,
             lambda p: _wan14b(p, "t2v"), ["13", "14"], est_he="כמה דקות", est_en="a few minutes"),
]}


def resolve_params(t: Template, given: dict) -> dict:
    """Merge with defaults, clamp numbers to the template's limits, snap sizes to what the models accept."""
    import random
    p = {**t.defaults, **{k: v for k, v in given.items() if v is not None}}
    prompt = str(p.get("prompt", "")).strip()
    if not prompt:
        raise ValueError("prompt is required")
    p["prompt"] = prompt[:4000]
    p["negative"] = str(p.get("negative", ""))[:4000]
    for k, (lo, hi) in t.limits.items():
        p[k] = max(lo, min(hi, int(p.get(k, t.defaults.get(k, lo)))))
    for k in ("width", "height"):
        p[k] = p[k] // (32 if t.kind == "video" else 8) * (32 if t.kind == "video" else 8)
    if "frames" in p:  # Wan needs 4n+1 frames
        p["frames"] = (p["frames"] - 1) // 4 * 4 + 1
    seed = p.get("seed")
    p["seed"] = int(seed) if seed not in (None, "", -1) else random.randint(0, 2**48)
    return p
