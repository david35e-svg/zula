import os
import tempfile

os.environ["ZULA_HOME"] = tempfile.mkdtemp(prefix="zula_test_")
os.environ["ZULA_TOKEN"] = "test-token"
os.environ["ZULA_DISABLE_AUTOSTART"] = "1"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from starlette.websockets import WebSocketDisconnect  # noqa: E402

from zula import db, hardware  # noqa: E402
from zula.main import app  # noqa: E402


def client(token="test-token"):
    return TestClient(app, headers={"X-Zula-Token": token} if token else {})


def test_health_and_home():
    with client() as c:
        r = c.get("/api/health")
        assert r.status_code == 200 and r.json()["ok"]
        assert r.json()["home"] == os.environ["ZULA_HOME"]


def test_project_crud_keeps_files():
    with client() as c:
        r = c.post("/api/projects", json={"name": "  יום הולדת לאמא  ", "type": "film"})
        assert r.status_code == 201
        p = r.json()
        assert p["name"] == "יום הולדת לאמא"
        folder = os.path.join(os.environ["ZULA_HOME"], "projects", p["id"])
        assert os.path.isdir(folder)
        assert any(x["id"] == p["id"] for x in c.get("/api/projects").json())
        r = c.patch(f"/api/projects/{p['id']}", json={"description": "סרט קולנועי"})
        assert r.json()["description"] == "סרט קולנועי"
        r = c.delete(f"/api/projects/{p['id']}")
        assert r.json()["files_kept"] is True
        assert os.path.isdir(folder), "deleting a project must not delete its folder"
        assert c.get(f"/api/projects/{p['id']}").status_code == 404


def test_timestamps_carry_utc_offset():
    with client() as c:
        p = c.post("/api/projects", json={"name": "tz"}).json()
        assert p["updated_at"].endswith("+00:00")
        assert c.get(f"/api/projects/{p['id']}").json()["created_at"].endswith("+00:00")
        c.delete(f"/api/projects/{p['id']}")


def test_project_validation():
    with client() as c:
        assert c.post("/api/projects", json={"name": ""}).status_code == 422
        assert c.post("/api/projects", json={"name": "x", "type": "nope"}).status_code == 422


def test_settings_roundtrip_and_validation():
    with client() as c:
        assert c.get("/api/settings").json()["language"] == "he"
        assert c.patch("/api/settings", json={"language": "en"}).json()["language"] == "en"
        assert c.patch("/api/settings", json={"language": "fr"}).status_code == 422
        assert c.patch("/api/settings", json={"comfy_url": "not a url"}).status_code == 422
        c.patch("/api/settings", json={"language": "he"})


def test_comfy_offline_is_reported_honestly():
    with client() as c:
        c.patch("/api/settings", json={"comfy_url": "http://127.0.0.1:1"})
        s = c.get("/api/comfy/status").json()
        assert s["online"] is False
        assert c.get("/api/comfy/models").status_code == 503
        c.patch("/api/settings", json={"comfy_url": "http://127.0.0.1:8188"})


def test_system_snapshot_shape():
    s = hardware.snapshot()
    assert s["ram"]["total_gb"] > 0 and s["cpu"]["threads"] > 0 and s["disks"]
    assert s["profile"] in {"cloud", "local_lite", "local_balanced", "local_cinema"}


def test_profile_rules():
    assert hardware.profile_for(None) == "cloud"
    assert hardware.profile_for(6144) == "local_lite"
    assert hardware.profile_for(8192) == "local_balanced"
    assert hardware.profile_for(24576) == "local_cinema"


def test_backup_creates_file():
    with client() as c:
        r = c.post("/api/backup").json()
        assert os.path.getsize(r["path"]) > 0


def test_websocket_pushes_system():
    with client() as c, c.websocket_connect("/ws?token=test-token") as ws:
        msg = ws.receive_json()
        assert msg["type"] == "system" and "ram" in msg["data"]


def test_jobs_create_list_cancel():
    with client() as c:
        p = c.post("/api/projects", json={"name": "jobs"}).json()
        j = c.post("/api/jobs", json={"title": "  שיפור וידאו  ", "category": "video", "project_id": p["id"]}).json()
        assert j["title"] == "שיפור וידאו" and j["status"] == "queued" and j["category"] == "video"
        assert j["created_at"].endswith("+00:00")
        assert any(x["id"] == j["id"] for x in c.get(f"/api/jobs?project_id={p['id']}").json())
        r = c.post(f"/api/jobs/{j['id']}/cancel")
        assert r.json()["status"] == "cancelled" and r.json()["finished_at"]
        assert c.post(f"/api/jobs/{j['id']}/cancel").status_code == 409
        assert c.post("/api/jobs", json={"title": "   "}).status_code == 422
        assert c.post("/api/jobs", json={"title": "x", "category": "nope"}).status_code == 422
        assert c.post("/api/jobs", json={"title": "x", "project_id": "missing"}).status_code == 404
        c.delete(f"/api/projects/{p['id']}")


# ---------- generation (phase 4) ----------

OFFLINE = "http://127.0.0.1:1"  # nothing listens here: ComfyUI "offline" regardless of the real machine


def test_templates_listed_with_unknown_readiness_when_comfy_offline():
    with client() as c:
        c.patch("/api/settings", json={"comfy_url": OFFLINE})
        ts = c.get("/api/comfy/templates").json()
        ids = {t["id"] for t in ts}
        assert {"sdxl_image", "wan22_5b_t2v", "wan22_5b_i2v", "wan22_14b_i2v", "wan22_14b_t2v"} <= ids
        assert all(t["ready"] is None and t["models"] for t in ts)
        assert next(t for t in ts if t["id"] == "wan22_5b_i2v")["needs_image"] is True


def test_generate_validates_and_queues_and_cancels():
    with client() as c:
        c.patch("/api/settings", json={"comfy_url": OFFLINE})
        assert c.post("/api/generate", json={"template": "nope", "params": {"prompt": "x"}}).status_code == 404
        assert c.post("/api/generate", json={"template": "sdxl_image", "params": {"prompt": "  "}}).status_code == 422
        assert c.post("/api/generate", json={"template": "wan22_5b_i2v", "params": {"prompt": "x"}}).status_code == 422
        r = c.post("/api/generate", json={"template": "wan22_5b_t2v",
                                         "params": {"prompt": "sea", "width": 5000, "frames": 50, "steps": 1, "seed": 7}})
        assert r.status_code == 201, r.text
        j = r.json()
        assert j["engine"] == "comfy" and j["status"] == "queued" and j["category"] == "video"
        p = j["params"]
        assert p["width"] == 1280 and p["frames"] == 49 and p["steps"] == 4 and p["seed"] == 7
        assert c.post(f"/api/jobs/{j['id']}/cancel").json()["status"] == "cancelled"


def test_upload_asset_copies_and_serves_file(tmp_path):
    with client() as c:
        src = tmp_path / "photo.png"
        src.write_bytes(b"\x89PNG fake")
        with src.open("rb") as fh:
            r = c.post("/api/assets/upload", files={"file": ("photo.png", fh, "image/png")})
        assert r.status_code == 201, r.text
        a = r.json()
        assert a["kind"] == "image" and a["source"] == "import"
        assert src.read_bytes() == b"\x89PNG fake"  # original untouched
        assert c.get(f"/api/assets/{a['id']}/file").content == b"\x89PNG fake"
        with src.open("rb") as fh:  # same name again → new file, never overwritten
            b = c.post("/api/assets/upload", files={"file": ("photo.png", fh, "image/png")}).json()
        assert b["name"] != a["name"]
        with src.open("rb") as fh:
            assert c.post("/api/assets/upload", files={"file": ("x.exe", fh)}).status_code == 415
        assert any(x["id"] == a["id"] for x in c.get("/api/assets").json())


def test_comfy_output_names_cannot_escape_project_folder(tmp_path):
    from zula.runner import safe_output_path
    ok = safe_output_path(tmp_path, "job1", "zula/sdxl_00001_.png")
    assert ok.parent == tmp_path and ok.name == "job1_sdxl_00001_.png"
    for bad in ("..\\..\\evil.png", "../../../Windows/x.exe", "C:\\x\\run.bat", "noext", ".."):
        try:
            p = safe_output_path(tmp_path, "job1", bad)
        except ValueError:
            continue
        assert p.resolve().parent == tmp_path.resolve() and p.suffix in (".png",), bad


def test_comfy_path_must_be_a_portable_install(tmp_path):
    with client() as c:
        assert c.patch("/api/settings", json={"comfy_path": str(tmp_path)}).status_code == 422


# ---------- security ----------

def test_api_requires_token():
    with client(token=None) as c:
        assert c.get("/api/projects").status_code == 401
        assert c.post("/api/projects", json={"name": "x"}).status_code == 401
    with client(token="wrong") as c:
        assert c.get("/api/health").status_code == 401


def test_websocket_rejects_missing_token_and_foreign_origin():
    with client() as c:
        with pytest.raises(WebSocketDisconnect):
            with c.websocket_connect("/ws") as ws:
                ws.receive_json()
        with pytest.raises(WebSocketDisconnect):
            with c.websocket_connect("/ws?token=test-token", headers={"origin": "https://evil.example"}) as ws:
                ws.receive_json()


def test_cors_only_for_known_origins():
    with client() as c:
        pre = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type,x-zula-token"}
        bad = c.options("/api/projects", headers={"Origin": "https://evil.example", **pre})
        assert "access-control-allow-origin" not in bad.headers
        for origin in ("null", "file://"):
            r = c.options("/api/projects", headers={"Origin": origin, **pre})
            assert "access-control-allow-origin" not in r.headers
        good = c.options("/api/projects", headers={"Origin": "app://zula", **pre})
        assert good.headers.get("access-control-allow-origin") == "app://zula"


def test_token_file_is_per_user_and_owner_only(monkeypatch, tmp_path):
    import subprocess
    import sys
    from zula import config
    monkeypatch.delenv("ZULA_TOKEN")
    monkeypatch.setenv("LOCALAPPDATA", str(tmp_path))
    monkeypatch.setenv("HOME", str(tmp_path))
    t = config.token()
    p = config.token_path()
    assert p.is_relative_to(tmp_path) and len(t) >= 40
    assert config.token() == t, "token must be stable once created"
    if sys.platform == "win32":
        acl = subprocess.run(["icacls", str(p)], capture_output=True, text=True).stdout
        grants = [l for l in acl.splitlines()[0:5] if ":(" in l]
        assert len(grants) == 1 and os.environ["USERNAME"].lower() in grants[0].lower(), acl
    else:
        assert (p.stat().st_mode & 0o777) == 0o600


def test_dns_rebinding_host_rejected():
    with client() as c:
        assert c.get("/api/health", headers={"Host": "attacker.example"}).status_code == 400


def test_comfy_url_must_be_loopback():
    with client() as c:
        for url in ("http://169.254.169.254/", "http://192.168.1.5:8188", "http://example.com"):
            assert c.patch("/api/settings", json={"comfy_url": url}).status_code == 422
        assert c.patch("/api/settings", json={"comfy_url": "http://localhost:8188"}).status_code == 200
        c.patch("/api/settings", json={"comfy_url": "http://127.0.0.1:8188"})
