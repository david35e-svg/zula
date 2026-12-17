"""Download ZULA's video model set into the existing ComfyUI models folder.

- Sizes and sha256 come from the Hugging Face tree API (LFS oid); every file is verified after download.
- Resumable (.part + HTTP Range). Never overwrites an existing file: a present file is only verified.
- Usage: python -I download_models.py <ComfyUI models dir> [--dry-run]
"""
import hashlib, json, os, sys, time, urllib.request
from pathlib import Path

UA = {"User-Agent": "zula-model-setup"}
W22 = "Comfy-Org/Wan_2.2_ComfyUI_Repackaged"
SET = [  # (repo, path in repo, target folder)
    (W22, "split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors", "text_encoders"),
    (W22, "split_files/vae/wan2.2_vae.safetensors", "vae"),
    (W22, "split_files/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors", "diffusion_models"),
    ("QuantStack/Wan2.2-I2V-A14B-GGUF", "HighNoise/Wan2.2-I2V-A14B-HighNoise-Q5_K_M.gguf", "diffusion_models"),
    ("QuantStack/Wan2.2-I2V-A14B-GGUF", "LowNoise/Wan2.2-I2V-A14B-LowNoise-Q5_K_M.gguf", "diffusion_models"),
    ("QuantStack/Wan2.2-T2V-A14B-GGUF", "HighNoise/Wan2.2-T2V-A14B-HighNoise-Q5_K_M.gguf", "diffusion_models"),
    ("QuantStack/Wan2.2-T2V-A14B-GGUF", "LowNoise/Wan2.2-T2V-A14B-LowNoise-Q5_K_M.gguf", "diffusion_models"),
    (W22, "split_files/loras/wan2.2_t2v_lightx2v_4steps_lora_v1.1_high_noise.safetensors", "loras"),
    (W22, "split_files/loras/wan2.2_t2v_lightx2v_4steps_lora_v1.1_low_noise.safetensors", "loras"),
    ("Lightricks/LTX-Video", "ltxv-2b-0.9.8-distilled-fp8.safetensors", "checkpoints"),
    ("comfyanonymous/flux_text_encoders", "t5xxl_fp8_e4m3fn_scaled.safetensors", "text_encoders"),
    ("Kijai/MMAudio_safetensors", "mmaudio_large_44k_v2_fp16.safetensors", "mmaudio"),
    ("Kijai/MMAudio_safetensors", "mmaudio_synchformer_fp16.safetensors", "mmaudio"),
    ("Kijai/MMAudio_safetensors", "mmaudio_vae_44k_fp16.safetensors", "mmaudio"),
    ("Kijai/MMAudio_safetensors", "apple_DFN5B-CLIP-ViT-H-14-384_fp16.safetensors", "mmaudio"),
    ("Kijai/SUPIR_pruned", "SUPIR-v0Q_fp16.safetensors", "checkpoints"),
]


def meta(repo, path):
    d, name = (path.rsplit("/", 1) + [""])[:2] if "/" in path else ("", path)
    url = f"https://huggingface.co/api/models/{repo}/tree/main/{d}"
    for f in json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60)):
        if f["path"] == path:
            return f["size"], f["lfs"]["oid"]
    raise FileNotFoundError(f"{repo}/{path}")


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as fh:
        while b := fh.read(16 << 20):
            h.update(b)
    return h.hexdigest()


def fetch(repo, path, dest, size):
    part = dest.with_name(dest.name + ".part")
    have = part.stat().st_size if part.exists() else 0
    url = f"https://huggingface.co/{repo}/resolve/main/{path}"
    for attempt in range(8):
        try:
            req = urllib.request.Request(url, headers={**UA, "Range": f"bytes={have}-"} if have else UA)
            with urllib.request.urlopen(req, timeout=60) as r, open(part, "ab" if have else "wb") as out:
                if have and r.status != 206:
                    out.truncate(0); have = 0
                t0, last = time.time(), 0
                while chunk := r.read(8 << 20):
                    out.write(chunk); have += len(chunk)
                    if time.time() - last > 30:
                        last = time.time()
                        print(f"    {have/1e9:6.2f}/{size/1e9:.2f} GB", flush=True)
            if have >= size:
                return part
        except Exception as e:
            print(f"    retry {attempt+1}: {e}", flush=True)
            time.sleep(10)
            have = part.stat().st_size if part.exists() else 0
    raise RuntimeError(f"download failed: {path}")


def main():
    models = Path(sys.argv[1]); dry = "--dry-run" in sys.argv
    total, report = 0, []
    for repo, path, folder in SET:
        size, oid = meta(repo, path)
        dest = models / folder / Path(path).name
        total += size
        print(f"== {folder}/{dest.name}  {size/1e9:.2f} GB  ({repo})", flush=True)
        if dry:
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists():
            ok = dest.stat().st_size == size and sha256(dest) == oid
            print(f"   exists – {'verified' if ok else 'DIFFERENT FILE, left untouched'}", flush=True)
            report.append((dest.name, size, "exists-ok" if ok else "exists-different"))
            continue
        part = fetch(repo, path, dest, size)
        if part.stat().st_size != size or sha256(part) != oid:
            print("   HASH MISMATCH – kept as .part, not installed", flush=True)
            report.append((dest.name, size, "hash-mismatch"))
            continue
        os.replace(part, dest)
        print("   OK sha256 verified", flush=True)
        report.append((dest.name, size, "ok"))
    print(f"TOTAL {total/1e9:.1f} GB")
    for n, s, st in report:
        print(f"RESULT {st:16} {s/1e9:6.2f} GB  {n}")


if __name__ == "__main__":
    main()
