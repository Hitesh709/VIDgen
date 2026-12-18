import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from threading import Lock, Thread

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from core.model import LocalVideoModel

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = Path(os.getenv("VIDGEN_OUTPUT_DIR", BASE_DIR / "outputs")).resolve()
DB_PATH = Path(os.getenv("VIDGEN_DATABASE", BASE_DIR / "data/vidgen.sqlite3")).resolve()
MODEL = LocalVideoModel()
ACTIVE = set()
ACTIVE_LOCK = Lock()
MAX_PROMPT_LENGTH = 1200
MAX_CONCURRENT_JOBS = max(1, int(os.getenv("VIDGEN_MAX_CONCURRENT_JOBS", "1")))
app = FastAPI(title="VIDgen Engine", version="0.3.0-cpu", description="CPU-first video renderer with job metadata and progress")
origins = [x.strip() for x in os.getenv("VIDGEN_ALLOWED_ORIGINS", "http://localhost:5173").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


@contextmanager
def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH, timeout=30)
    db.row_factory = sqlite3.Row
    try:
        db.execute("""CREATE TABLE IF NOT EXISTS jobs (
            id TEXT PRIMARY KEY, prompt TEXT NOT NULL, duration_seconds INTEGER NOT NULL,
            aspect_ratio TEXT NOT NULL, style TEXT NOT NULL, status TEXT NOT NULL,
            created_at TEXT NOT NULL, error TEXT, output_file TEXT,
            progress REAL NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT ''
        )""")
        # Upgrade older SQLite files safely without deleting existing jobs.
        columns = {row["name"] for row in db.execute("PRAGMA table_info(jobs)").fetchall()}
        if "progress" not in columns:
            db.execute("ALTER TABLE jobs ADD COLUMN progress REAL NOT NULL DEFAULT 0")
        if "updated_at" not in columns:
            db.execute("ALTER TABLE jobs ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''")
        db.commit()
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def update_job(job_id, **fields):
    allowed = {"status", "error", "output_file", "progress", "updated_at"}
    if not fields or not set(fields).issubset(allowed):
        raise ValueError("Invalid job update fields.")
    fields["updated_at"] = datetime.now(timezone.utc).isoformat()
    assignments = ", ".join(f"{name}=?" for name in fields)
    values = list(fields.values()) + [job_id]
    with connect() as db:
        db.execute(f"UPDATE jobs SET {assignments} WHERE id=?", values)


def job_dict(row):
    item = dict(row)
    item["video_url"] = f"/videos/{item['id']}.mp4" if item.get("output_file") else None
    item.pop("output_file", None)
    return item


def render_job(job_id, prompt, duration_seconds, aspect_ratio, style):
    output = OUTPUT_DIR / f"{job_id}.mp4"
    try:
        update_job(job_id, status="running", progress=0.02)
        MODEL.render(prompt, duration_seconds, aspect_ratio, style, output)
        if not output.is_file() or output.stat().st_size < 1024:
            raise RuntimeError("Renderer finished without a valid MP4 output.")
        update_job(job_id, status="succeeded", output_file=str(output), progress=1.0)
    except Exception as exc:
        update_job(job_id, status="failed", error=str(exc)[:1000], progress=0.0)
    finally:
        with ACTIVE_LOCK:
            ACTIVE.discard(job_id)


@app.get("/health")
def health():
    with ACTIVE_LOCK:
        active = len(ACTIVE)
    return {"status": "ok", "engine": "VIDgen CPU-first Engine", "render_mode": os.getenv("VIDGEN_RENDER_MODE", "cpu"), "gpu_required": False, "active_jobs": active, "max_concurrent_jobs": MAX_CONCURRENT_JOBS}


@app.post("/jobs", status_code=202)
async def create_job(prompt: str = Form(...), duration_seconds: int = Form(6), aspect_ratio: str = Form("3:2"), style: str = Form("Cinematic"), reference: UploadFile | None = File(None)):
    prompt = prompt.strip()
    if not prompt or len(prompt) > MAX_PROMPT_LENGTH:
        raise HTTPException(400, "Prompt must contain 1–1,200 characters.")
    if duration_seconds not in (6, 15, 30, 60):
        raise HTTPException(400, "Choose 6, 15, 30 or 60 seconds.")
    if aspect_ratio not in ("3:2", "16:9"):
        raise HTTPException(400, "Choose 3:2 or 16:9.")
    if reference is not None:
        raise HTTPException(501, "Reference image animation is planned, not available in CPU renderer yet.")
    with ACTIVE_LOCK:
        if len(ACTIVE) >= MAX_CONCURRENT_JOBS:
            raise HTTPException(429, "Render queue is busy. Try again shortly.")
        job_id = uuid.uuid4().hex
        ACTIVE.add(job_id)
    created = datetime.now(timezone.utc).isoformat()
    try:
        with connect() as db:
            db.execute("INSERT INTO jobs (id,prompt,duration_seconds,aspect_ratio,style,status,created_at,progress,updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
                       (job_id, prompt, duration_seconds, aspect_ratio, style, "queued", created, 0.0, created))
    except Exception:
        with ACTIVE_LOCK:
            ACTIVE.discard(job_id)
        raise
    Thread(target=render_job, args=(job_id, prompt, duration_seconds, aspect_ratio, style), daemon=True).start()
    return {"id": job_id, "status": "queued"}


@app.get("/jobs/{job_id}")
def get_job(job_id: str):
    with connect() as db:
        row = db.execute("SELECT * FROM jobs WHERE id=?", (job_id,)).fetchone()
    if row is None:
        raise HTTPException(404, "Job not found.")
    return job_dict(row)


@app.get("/videos/{job_id}.mp4")
def get_video(job_id: str):
    with connect() as db:
        row = db.execute("SELECT output_file,status FROM jobs WHERE id=?", (job_id,)).fetchone()
    if row is None or row["status"] != "succeeded" or not row["output_file"]:
        raise HTTPException(404, "Video is not ready.")
    path = Path(row["output_file"]).resolve()
    if path.parent != OUTPUT_DIR or not path.is_file():
        raise HTTPException(404, "Video file not found.")
    return FileResponse(path, media_type="video/mp4", filename=f"vidgen-{job_id}.mp4")
