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
app = FastAPI(title="VIDgen Engine", version="0.2.0-cpu", description="Local CPU-first video renderer")
origins = [x.strip() for x in os.getenv("VIDGEN_ALLOWED_ORIGINS", "http://localhost:5173").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=False, allow_methods=["GET","POST"], allow_headers=["Content-Type"])

@contextmanager
def connect():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH, timeout=30); db.row_factory = sqlite3.Row
    try:
        db.execute("""CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY,prompt TEXT NOT NULL,duration_seconds INTEGER NOT NULL,aspect_ratio TEXT NOT NULL,style TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL,error TEXT,output_file TEXT)""")
        db.commit(); yield db; db.commit()
    except Exception:
        db.rollback(); raise
    finally: db.close()

def job_dict(row):
    item=dict(row); item["video_url"]=f"/videos/{item['id']}.mp4" if item.get("output_file") else None; item.pop("output_file",None); return item

def render_job(job_id,prompt,duration_seconds,aspect_ratio,style):
    output=OUTPUT_DIR/f"{job_id}.mp4"
    try:
        with connect() as db: db.execute("UPDATE jobs SET status='running' WHERE id=?",(job_id,))
        MODEL.render(prompt,duration_seconds,aspect_ratio,style,output)
        with connect() as db: db.execute("UPDATE jobs SET status='succeeded',output_file=? WHERE id=?",(str(output),job_id))
    except Exception as exc:
        with connect() as db: db.execute("UPDATE jobs SET status='failed',error=? WHERE id=?",(str(exc)[:1000],job_id))
    finally:
        with ACTIVE_LOCK: ACTIVE.discard(job_id)

@app.get("/health")
def health():
    with ACTIVE_LOCK: active=len(ACTIVE)
    return {"status":"ok","engine":"VIDgen CPU-first Engine","render_mode":os.getenv("VIDGEN_RENDER_MODE","cpu"),"gpu_required":False,"active_jobs":active}

@app.post("/jobs",status_code=202)
async def create_job(prompt:str=Form(...),duration_seconds:int=Form(6),aspect_ratio:str=Form("3:2"),style:str=Form("Cinematic"),reference:UploadFile|None=File(None)):
    prompt=prompt.strip()
    if not prompt or len(prompt)>1200: raise HTTPException(400,"Prompt must contain 1–1,200 characters.")
    if duration_seconds not in (6,15,30,60): raise HTTPException(400,"Choose 6, 15, 30 or 60 seconds.")
    if aspect_ratio not in ("3:2","16:9"): raise HTTPException(400,"Choose 3:2 or 16:9.")
    if reference is not None: raise HTTPException(501,"Reference image animation is planned, not available in CPU renderer yet.")
    with ACTIVE_LOCK:
        if len(ACTIVE)>=max(1,int(os.getenv("VIDGEN_MAX_CONCURRENT_JOBS","1"))): raise HTTPException(429,"Render queue is busy. Try again shortly.")
        job_id=uuid.uuid4().hex; ACTIVE.add(job_id)
    created=datetime.now(timezone.utc).isoformat()
    try:
        with connect() as db: db.execute("INSERT INTO jobs (id,prompt,duration_seconds,aspect_ratio,style,status,created_at) VALUES (?,?,?,?,?,?,?)",(job_id,prompt,duration_seconds,aspect_ratio,style,"queued",created))
    except Exception:
        with ACTIVE_LOCK: ACTIVE.discard(job_id)
        raise
    Thread(target=render_job,args=(job_id,prompt,duration_seconds,aspect_ratio,style),daemon=True).start()
    return {"id":job_id,"status":"queued"}

@app.get("/jobs/{job_id}")
def get_job(job_id:str):
    with connect() as db: row=db.execute("SELECT * FROM jobs WHERE id=?",(job_id,)).fetchone()
    if row is None: raise HTTPException(404,"Job not found.")
    return job_dict(row)

@app.get("/videos/{job_id}.mp4")
def get_video(job_id:str):
    with connect() as db: row=db.execute("SELECT output_file,status FROM jobs WHERE id=?",(job_id,)).fetchone()
    if row is None or row["status"]!="succeeded" or not row["output_file"]: raise HTTPException(404,"Video is not ready.")
    path=Path(row["output_file"]).resolve()
    if path.parent!=OUTPUT_DIR or not path.is_file(): raise HTTPException(404,"Video file not found.")
    return FileResponse(path,media_type="video/mp4",filename=f"vidgen-{job_id}.mp4")
