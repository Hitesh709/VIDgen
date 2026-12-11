import hmac
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock, Thread

import torch
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from core.model import LocalVideoModel

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = Path(os.getenv("VIDGEN_OUTPUT_DIR", BASE_DIR / "outputs")).resolve()
DB_PATH = Path(os.getenv("VIDGEN_DATABASE", BASE_DIR / "data/vidgen.sqlite3")).resolve()
MODEL = LocalVideoModel()
ACTIVE = set()
ACTIVE_LOCK = Lock()

app = FastAPI(
    title="VIDgen Engine",
    version="0.1.0",
    description="Self-hosted video generation core",
)
origins = [
    origin.strip()
    for origin in os.getenv(
        "VIDGEN_ALLOWED_ORIGINS", "http://localhost:5173"
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

@app.middleware("http")
async def protect_engine(request, call_next):
    # Set VIDGEN_API_TOKEN on the GPU host. The Vercel server-side proxy
    # supplies this header; the browser never receives the secret.
    expected = os.getenv("VIDGEN_API_TOKEN", "").strip()
    if expected:
        supplied = request.headers.get("x-vidgen-token", "")
        if not hmac.compare_digest(supplied, expected):
            return JSONResponse(status_code=401, content={"detail": "Invalid engine credentials."})
    return await call_next(request)


@contextmanager
def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH, timeout=30)
    db.row_factory = sqlite3.Row
    try:
        db.execute(
            """CREATE TABLE IF NOT EXISTS jobs (
                id TEXT PRIMARY KEY,
                prompt TEXT NOT NULL,
                duration_seconds INTEGER NOT NULL,
                aspect_ratio TEXT NOT NULL,
                style TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                error TEXT,
                output_file TEXT
            )"""
        )
        db.commit()
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def job_dict(row):
    item = dict(row)
    item["video_url"] = (
        f"/videos/{item['id']}.mp4" if item.get("output_file") else None
    )
    item.pop("output_file", None)
    return item


def render_job(
    job_id: str,
    prompt: str,
    duration_seconds: int,
    aspect_ratio: str,
    style: str,
):
    output = OUTPUT_DIR / f"{job_id}.mp4"
    try:
        with connect() as db:
            db.execute(
                "UPDATE jobs SET status='running' WHERE id=?", (job_id,)
            )
        MODEL.render(prompt, duration_seconds, aspect_ratio, style, output)
        with connect() as db:
            db.execute(
                "UPDATE jobs SET status='succeeded', output_file=? WHERE id=?",
                (str(output), job_id),
            )
    except Exception as exc:
        with connect() as db:
            db.execute(
                "UPDATE jobs SET status='failed', error=? WHERE id=?",
                (str(exc)[:1000], job_id),
            )
    finally:
        with ACTIVE_LOCK:
            ACTIVE.discard(job_id)


@app.get("/health")
def health():
    model_path = os.getenv("VIDGEN_MODEL_PATH", "").strip()
    with ACTIVE_LOCK:
        active_jobs = len(ACTIVE)
    return {
        "status": "ok",
        "engine": "VIDgen Local Engine",
        "model_configured": bool(model_path and Path(model_path).is_dir()),
        "gpu_available": torch.cuda.is_available(),
        "gpu_name": torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
        "active_jobs": active_jobs,
    }


@app.post("/jobs", status_code=202)
async def create_job(
    prompt: str = Form(...),
    duration_seconds: int = Form(5),
    aspect_ratio: str = Form("16:9"),
    style: str = Form("Cinematic"),
    reference: UploadFile | None = File(None),
):
    prompt = prompt.strip()
    if not prompt or len(prompt) > 1200:
        raise HTTPException(400, "Prompt must contain 1–1,200 characters.")
    if duration_seconds != 6:
        raise HTTPException(400, "Unsupported duration.")
    if aspect_ratio != "3:2":
        raise HTTPException(400, "Unsupported aspect ratio.")
    if reference is not None:
        raise HTTPException(
            501,
            "Image conditioning is not available in VIDgen Engine v0.1. Use text-to-video.",
        )

    model_path = os.getenv("VIDGEN_MODEL_PATH", "").strip()
    if not model_path or not Path(model_path).is_dir():
        raise HTTPException(
            503,
            "No local video model is installed. Configure VIDGEN_MODEL_PATH on the GPU host.",
        )

    job_id = uuid.uuid4().hex
    created = datetime.now(timezone.utc).isoformat()
    with ACTIVE_LOCK:
        max_jobs = max(1, int(os.getenv("VIDGEN_MAX_CONCURRENT_JOBS", "1")))
        if len(ACTIVE) >= max_jobs:
            raise HTTPException(
                429, "The local render queue is busy. Try again shortly."
            )
        ACTIVE.add(job_id)

    try:
        with connect() as db:
            db.execute(
                """INSERT INTO jobs
                (id, prompt, duration_seconds, aspect_ratio, style, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (
                    job_id,
                    prompt,
                    duration_seconds,
                    aspect_ratio,
                    style,
                    "queued",
                    created,
                ),
            )
    except Exception:
        with ACTIVE_LOCK:
            ACTIVE.discard(job_id)
        raise

    worker = Thread(
        target=render_job,
        args=(job_id, prompt, duration_seconds, aspect_ratio, style),
        daemon=True,
    )
    worker.start()
    return {"id": job_id, "status": "queued"}


@app.get("/jobs/{job_id}")
def get_job(job_id: str):
    with connect() as db:
        row = db.execute(
            "SELECT * FROM jobs WHERE id=?", (job_id,)
        ).fetchone()
    if row is None:
        raise HTTPException(404, "Job not found.")
    return job_dict(row)


@app.get("/videos/{job_id}.mp4")
def get_video(job_id: str):
    with connect() as db:
        row = db.execute(
            "SELECT output_file, status FROM jobs WHERE id=?", (job_id,)
        ).fetchone()
    if row is None or row["status"] != "succeeded" or not row["output_file"]:
        raise HTTPException(404, "Video is not ready.")
    path = Path(row["output_file"]).resolve()
    if path.parent != OUTPUT_DIR or not path.is_file():
        raise HTTPException(404, "Video file not found.")
    return FileResponse(
        path,
        media_type="video/mp4",
        filename=f"vidgen-{job_id}.mp4",
    )
