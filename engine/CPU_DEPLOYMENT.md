# VIDgen CPU Engine — Container Deployment

This is a lightweight CPU-first container for the procedural renderer. It does not install CUDA, PyTorch, or diffusion weights.

## Build (from repository root)
```bash
docker build -f engine/Dockerfile.cpu -t vidgen-engine .
docker run --rm -p 8000:8000 -v vidgen-output:/app/outputs -v vidgen-data:/app/data vidgen-engine
```

Check `http://localhost:8000/health`. The output and SQLite metadata directories are mounted as Docker volumes so container restarts do not erase them.

## Connect the Studio
Set `VITE_VIDGEN_ENGINE_URL` in Vercel to the deployed engine's HTTPS base URL, then redeploy the frontend. Set `VIDGEN_ALLOWED_ORIGINS` on the engine to the exact deployed Studio origin.

## Important production constraints
- CPU mode creates procedural animated motion-graphics/story-reel scenes, not photorealistic diffusion footage.
- One render worker is the default; simultaneous requests receive HTTP 429 instead of exhausting memory.
- SQLite and local output files suit a single persistent engine instance. For horizontally scaled or ephemeral hosting, move job state to Neon/Postgres and MP4 files to durable object storage, and add a durable queue/worker lease system.
- Before public launch, add authenticated job creation/download, per-user quotas, request timeouts, retention cleanup, and monitoring. CORS is not authentication.
- The CPU renderer's supported aspect ratios are 3:2 and 16:9; durations are 6, 15, 30, and 60 seconds.
