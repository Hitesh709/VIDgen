# VIDgen Engine v0.1 — CogVideoX-2B

This is the independent, self-hosted text-to-video engine. It makes no third-party inference API calls and does not automatically download model weights.

## Model
- Model: [zai-org/CogVideoX-2b](https://huggingface.co/zai-org/CogVideoX-2b)
- License: Apache 2.0 (see the model repository's LICENSE)
- Pipeline: Diffusers `CogVideoXPipeline`
- Input: text prompt
- Output: native 720×480 MP4, 6 seconds, 8 fps
- GPU execution: FP16 with model CPU offload and VAE tiling

Model weights must be downloaded to storage controlled by the project owner. The engine loads only from `VIDGEN_MODEL_PATH` with `local_files_only=True`.

## Install and start
```bash
cd engine
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Set VIDGEN_MODEL_PATH to the local CogVideoX-2B directory.
uvicorn app:app --host 0.0.0.0 --port 8000
```

For a GPU host, install a CUDA-compatible PyTorch build for that host before starting the engine. Do not assume a free notebook is a permanent public API server.

Set `VIDGEN_ENGINE_URL` and `VIDGEN_ENGINE_TOKEN` in Vercel Project Settings → Environment Variables. Set the matching `VIDGEN_API_TOKEN` on the GPU host. The website calls the same-origin `/api/engine` Vercel function, which adds the secret server-side; never put the token in a `VITE_` variable. Restrict `VIDGEN_ALLOWED_ORIGINS` to the exact frontend origin. Keep the GPU engine behind HTTPS and do not expose it without authentication.

## Connect the Vercel website

The Vercel project includes a server-side proxy at `/api/engine/*`. Configure these environment variables in Vercel:

- `VIDGEN_ENGINE_URL`: HTTPS base URL of your GPU machine's FastAPI engine (no trailing slash required).
- `VIDGEN_ENGINE_TOKEN`: long random secret shared with the GPU host.

On the GPU host, set the same secret as `VIDGEN_API_TOKEN`, plus `VIDGEN_MODEL_PATH` pointing to the downloaded CogVideoX-2B directory. Redeploy the Vercel project after setting its variables. The browser talks only to `/api/engine`; the secret remains server-side.

## v0.1 limits
- One local GPU worker; SQLite job metadata.
- Text-to-video only; exactly 6 seconds at 8 fps and native 720×480 resolution.
- Image conditioning is not implemented.
- Free GPU notebook sessions are suitable for testing, not persistent hosting.
- Production still needs authentication, persistent storage, durable queue recovery, quotas, monitoring, and a controlled GPU host.
