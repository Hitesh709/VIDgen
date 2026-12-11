# VIDgen — Independent AI Video Studio

VIDgen is being built as an independent, self-hosted AI video platform. The web studio is the user interface; the separate VIDgen Engine runs local model weights on GPU hardware controlled by the project owner.

## Architecture
- `src/`: React + Vite creative studio
- `engine/`: FastAPI job API, SQLite job metadata, local model loader and video output
- `engine/core/model.py`: local-only Diffusers model execution; model weights are loaded from disk
- No third-party inference API is called by the engine foundation

## Run the web studio
```bash
npm install
npm run dev
```

To connect the studio to a self-hosted engine, set `VITE_VIDGEN_ENGINE_URL` to the engine's HTTPS base URL in Vercel and redeploy.

## Run the independent engine
Read [engine/README.md](engine/README.md). The engine requires a GPU host and a locally installed, compatible video model directory. It uses `local_files_only=True` and will not download model weights or call a hosted inference service.

## Important current status
This repository now contains the independent engine foundation, not a finished proprietary video model. A compatible local model must be installed, and model-specific adapters, secure production authentication, persistent media storage, queue recovery, and GPU deployment still need to be completed. Image-to-video conditioning is not yet implemented by the generic adapter.

## Deploy
Vercel hosts the React studio. GPU inference must run on a machine you control; a standard Vercel frontend deployment is not a GPU model host.
