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

Set `VITE_VIDGEN_ENGINE_URL` in Vercel to the HTTPS base URL of the separately hosted engine. Restrict `VIDGEN_ALLOWED_ORIGINS` to the exact frontend origin. Do not expose an unauthenticated engine directly to the public internet.

## v0.1 limits
- One local GPU worker; SQLite job metadata.
- Text-to-video only; exactly 6 seconds at 8 fps and native 720×480 resolution.
- Image conditioning is not implemented.
- Free GPU notebook sessions are suitable for testing, not persistent hosting.
- Production still needs authentication, persistent storage, durable queue recovery, quotas, monitoring, and a controlled GPU host.
