# VIDgen Local Engine

This is the independent, self-hosted engine foundation. It does not call a third-party inference API and does not download model weights automatically.

## Requirements
- Linux GPU host with NVIDIA CUDA for practical video generation
- Python 3.10+
- A locally stored, Diffusers-compatible video model directory
- Enough GPU VRAM and disk space for the chosen model

## Start
```bash
cd engine
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit VIDGEN_MODEL_PATH to point at your locally stored model directory.
uvicorn app:app --host 0.0.0.0 --port 8000
```

Set `VITE_VIDGEN_ENGINE_URL` in the Vercel project to the HTTPS base URL of this engine. Restrict `VIDGEN_ALLOWED_ORIGINS` to the exact VIDgen frontend origin. Do not expose an unauthenticated engine directly to the public internet; put it behind authenticated access/reverse proxy before production use.

## Model independence
The loader uses `local_files_only=True` and loads weights from `VIDGEN_MODEL_PATH`. There is no vendor API key, hosted inference endpoint, or automatic model download. Model architectures differ, so models whose Diffusers pipeline returns non-standard video output need their own adapter in `adapters/`. The current generic adapter is the first execution baseline, not a claim that every video model is plug-and-play.

## Current limitations
- Job metadata is stored in SQLite on the engine host.
- Render execution is single-process and intended for a single GPU worker.
- Image-conditioned generation needs a model-specific adapter; reference uploads are accepted but not yet used for conditioning.
- For production, add persistent object storage, authentication, queue recovery, worker isolation, quotas, monitoring, and model-specific tests.
