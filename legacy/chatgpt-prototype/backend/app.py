from __future__ import annotations
import os
import platform
import sqlite3
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
from uuid import uuid4
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

APP_ROOT = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ.get("ZULA_DATA_DIR", str(APP_ROOT.parent / "data")))
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "zula.db"

def connect_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    with connect_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                details TEXT NOT NULL DEFAULT ''
            )
        """)
        conn.commit()

@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield

app = FastAPI(title="ZULA Local Backend", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

class JobCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    category: Literal["video", "image", "audio", "automation", "other"] = "other"
    details: str = Field(default="", max_length=4000)

@app.get("/api/health")
def health():
    return {"status": "ok", "service": "zula-backend", "version": "0.1.0"}

@app.get("/api/system")
def system_info():
    return {
        "platform": platform.platform(),
        "python": sys.version.split()[0],
        "architecture": platform.machine(),
        "backend": "online",
        "gpu": "not_detected_yet",
    }

@app.get("/api/jobs")
def list_jobs():
    with connect_db() as conn:
        rows = conn.execute("SELECT id,title,category,status,created_at,details FROM jobs ORDER BY created_at DESC").fetchall()
    return [dict(row) for row in rows]

@app.post("/api/jobs", status_code=201)
def create_job(payload: JobCreate):
    job = {
        "id": str(uuid4()),
        "title": payload.title.strip(),
        "category": payload.category,
        "status": "queued",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "details": payload.details,
    }
    if not job["title"]:
        raise HTTPException(status_code=422, detail="Job title cannot be empty")
    with connect_db() as conn:
        conn.execute(
            "INSERT INTO jobs (id,title,category,status,created_at,details) VALUES (:id,:title,:category,:status,:created_at,:details)",
            job,
        )
        conn.commit()
    return job
