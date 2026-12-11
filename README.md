# VIDgen — Independent AI Video Studio

VIDgen is being built as an independent, self-hosted AI video platform. The web studio is the user interface; the separate VIDgen Engine runs locally stored model weights on GPU hardware controlled by the project owner.

## Architecture
- `src/`: React + Vite creative studio
- `engine/`: FastAPI job API, SQLite job metadata, local model loader and MP4 output
- `engine/core/model.py`: explicit CogVideoX-2B adapter, loaded from local disk only
- No third-party inference API is called by the engine

## First model: CogVideoX-2B
VIDgen Engine v0.1 uses [CogVideoX-2B](https://huggingface.co/zai-org/CogVideoX-2b), an open model released under Apache 2.0. The model weights are downloaded once to storage controlled by the project owner, then loaded with `local_files_only=True`. Downloading public weights is not the same as using a hosted inference API.

The first milestone is deliberately limited to a native 720×480, 6-second, 8-fps text-to-video clip. Aspect-ratio conversion, longer clips, image-to-video, and multi-model routing are later milestones.

## Run the web studio
```bash
npm install
npm run dev
```

To connect the studio to a self-hosted engine, configure `VIDGEN_ENGINE_URL` and `VIDGEN_ENGINE_TOKEN` in Vercel, and set the matching `VIDGEN_API_TOKEN` on your GPU host. The website uses a same-origin server-side proxy so the secret is never exposed in browser JavaScript. See `engine/README.md`.

## Test on a free GPU
Open [notebooks/VIDgen_CogVideoX2B_Kaggle.ipynb](notebooks/VIDgen_CogVideoX2B_Kaggle.ipynb) in Kaggle, enable Internet and a GPU accelerator, then run the notebook top to bottom. Free GPU availability is not guaranteed, and the notebook is for testing rather than permanent hosting.

## Run the independent engine
Read [engine/README.md](engine/README.md). The engine requires a GPU host and a local CogVideoX-2B model directory. It does not download model weights automatically or call a hosted inference service.

## Important current status
The repository contains the application and engine integration, but generation is not yet proven until the model is downloaded to a GPU session and a real MP4 test completes. Free Kaggle GPU sessions are temporary development/test environments, not permanent API hosting. Production needs a GPU machine controlled by the project owner.

## Deploy
Vercel hosts the React studio. GPU inference must run on a machine you control; a standard Vercel frontend deployment is not a GPU model host.
