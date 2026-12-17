"""ZULA Repository Intelligence - fetch live GitHub metadata for the research catalog.

Usage:  python tools/repo_intel/fetch_repos.py
Caches each repo in cache/<owner>__<name>.json and skips cached ones, so it can be
re-run after the unauthenticated rate limit (60/h) resets. Set GH_TOKEN for 5000/h.
Uses only the standard library. Never clones or installs anything.
"""
import json, os, sys, time, urllib.request, urllib.error
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).parent
CACHE = HERE / "cache"
CACHE.mkdir(exist_ok=True)
TOKEN = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")


def get(url):
    req = urllib.request.Request(url, headers={"Accept": "application/vnd.github+json", "User-Agent": "zula-repo-intel"})
    if TOKEN:
        req.add_header("Authorization", f"Bearer {TOKEN}")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.load(r), r.headers
    except urllib.error.HTTPError as e:
        return e.code, None, e.headers


def main():
    repos = json.loads((HERE / "repos.json").read_text(encoding="utf-8"))
    fetched = skipped = 0
    for item in repos:
        key = item["repo"].replace("/", "__")
        out = CACHE / f"{key}.json"
        if out.exists():
            skipped += 1
            continue
        status, data, headers = get(f"https://api.github.com/repos/{item['repo']}")
        if status == 403 or status == 429:
            reset = int(headers.get("X-RateLimit-Reset", "0"))
            print(f"Rate limited. Resets at {datetime.fromtimestamp(reset)}. Fetched {fetched}, cached {skipped}.")
            sys.exit(2)
        rec = {"requested": item["repo"], "http_status": status,
               "verified_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        if status == 200 and data:
            lic = data.get("license") or {}
            rec.update({
                "full_name": data["full_name"],
                "moved": data["full_name"].lower() != item["repo"].lower(),
                "description": data.get("description"),
                "license_spdx": lic.get("spdx_id"),
                "license_name": lic.get("name"),
                "archived": data.get("archived"),
                "disabled": data.get("disabled"),
                "fork": data.get("fork"),
                "stars": data.get("stargazers_count"),
                "open_issues": data.get("open_issues_count"),
                "pushed_at": data.get("pushed_at"),
                "created_at": data.get("created_at"),
                "default_branch": data.get("default_branch"),
                "language": data.get("language"),
                "topics": data.get("topics", []),
                "homepage": data.get("homepage"),
            })
        out.write_text(json.dumps(rec, indent=2, ensure_ascii=False), encoding="utf-8")
        fetched += 1
        time.sleep(0.3)
    print(f"Done. Fetched {fetched}, already cached {skipped}, total {len(repos)}.")


if __name__ == "__main__":
    main()
