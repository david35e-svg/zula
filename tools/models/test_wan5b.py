"""Real generation smoke test: Wan 2.2 TI2V-5B text-to-video through the ComfyUI API (127.0.0.1:8188).
Submits one prompt, waits for it, prints timing and the output file. Usage: python -I test_wan5b.py [frames] [steps]
"""
import json, sys, time, urllib.request, uuid

API = "http://127.0.0.1:8188"
frames = int(sys.argv[1]) if len(sys.argv) > 1 else 33
steps = int(sys.argv[2]) if len(sys.argv) > 2 else 20

wf = {
    "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "wan2.2_ti2v_5B_fp16.safetensors", "weight_dtype": "default"}},
    "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan"}},
    "3": {"class_type": "VAELoader", "inputs": {"vae_name": "wan2.2_vae.safetensors"}},
    "4": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text":
          "Cinematic slow dolly shot of a golden sunset over the Mediterranean sea, gentle waves, warm light, film grain"}},
    "5": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text":
          "blurry, low quality, distorted, watermark, text, static, overexposed"}},
    "6": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["1", 0], "shift": 8.0}},
    "7": {"class_type": "Wan22ImageToVideoLatent", "inputs": {"vae": ["3", 0], "width": 832, "height": 480, "length": frames, "batch_size": 1}},
    "8": {"class_type": "KSampler", "inputs": {"model": ["6", 0], "seed": 20261217, "steps": steps, "cfg": 5.0, "sampler_name": "uni_pc",
          "scheduler": "simple", "positive": ["4", 0], "negative": ["5", 0], "latent_image": ["7", 0], "denoise": 1.0}},
    "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
    "10": {"class_type": "VHS_VideoCombine", "inputs": {"images": ["9", 0], "frame_rate": 24, "loop_count": 0, "filename_prefix": "zula_test/wan22_5b",
           "format": "video/h264-mp4", "pingpong": False, "save_output": True}},
}


def call(path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body else None,
                                 headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=60))


t0 = time.time()
r = call("/prompt", {"prompt": wf, "client_id": str(uuid.uuid4())})
pid = r["prompt_id"]
print("queued", pid, "frames", frames, "steps", steps, flush=True)
while True:
    time.sleep(5)
    h = call(f"/history/{pid}")
    if pid in h:
        st = h[pid]["status"]
        print("status", st.get("status_str"), "completed", st.get("completed"), f"{time.time()-t0:.0f}s")
        for m in st.get("messages", []):
            if m[0] in ("execution_error", "execution_interrupted"):
                print("ERROR", json.dumps(m[1])[:1500])
        for node, out in h[pid]["outputs"].items():
            for g in out.get("gifs", []) + out.get("videos", []):
                print("OUTPUT", g.get("subfolder"), g.get("filename"), g.get("fullpath", ""))
        break
