# VIDgen CPU Engine — Job API and Operations

## Job lifecycle
- `POST /jobs` validates the prompt and options, creates a job row, and returns a job ID.
- `GET /jobs/{id}` returns status, timestamps, progress, and a video URL when complete.
- `GET /videos/{id}.mp4` serves the completed MP4.
- `GET /health` reports renderer mode and active worker capacity.

Job states are `queued`, `running`, `succeeded`, and `failed`. Progress is a coarse lifecycle indicator until the renderer reports frame-level progress.

## Storage
Configure `VIDGEN_DATABASE` and `VIDGEN_OUTPUT_DIR` to durable mounted paths. SQLite and local files are appropriate for a single persistent engine instance. A scalable production deployment should migrate metadata to Neon/Postgres and video files to durable object storage; do not use a shared SQLite file across multiple server replicas.

## Production security checklist
- Put the engine behind HTTPS and authenticate job creation, status, and downloads.
- Use CORS only as browser policy, not as access control.
- Restrict allowed origins to the actual Studio URL.
- Add per-account job quotas, prompt size limits, rate limiting, retention policy, and monitoring.
- Keep secrets server-side; never expose database or engine tokens in frontend source.
- Set a persistent volume for SQLite and MP4s until the managed storage migration is complete.

CPU renderer capability remains procedural motion graphics/story reels rather than photorealistic diffusion footage.
