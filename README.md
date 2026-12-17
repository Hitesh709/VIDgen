# VIDgen — CPU-first Independent Video Studio

VIDgen Studio now has a lightweight CPU-first rendering path intended for modest machines. It does not load CogVideoX, PyTorch or a diffusion model in CPU mode.

## CPU-first mode (default)
- Prompt-driven procedural cinematic scene cards with slow visual drift, layered shapes and text overlays.
- 6, 15, 30 and 60 second MP4 output.
- Frame-by-frame streaming into FFmpeg to avoid keeping the entire video in RAM.
- Minimal install: `pip install -r engine/requirements-cpu.txt`
- Set `VIDGEN_RENDER_MODE=cpu` (default), then run FastAPI as described in `engine/README.md`.

**Honest capability note:** CPU-first mode is a lightweight motion-graphics/story-reel renderer. It is not a diffusion model and does not generate photorealistic, continuous AI footage. A 60-second video is an output-length target; performance depends on CPU speed and FFmpeg configuration. A strict 2 GB RAM machine still needs real-device testing.

## Optional diffusion mode
CogVideoX-2B remains as an experimental model path, requiring a large local model download and much more memory/GPU capacity. Set `VIDGEN_RENDER_MODE=diffusion` and configure `VIDGEN_MODEL_PATH` to use it. CPU mode is the default.

## Architecture
- `src/`: React + Vite studio UI
- `engine/app.py`: FastAPI jobs API, SQLite job metadata, output serving
- `engine/core/cpu_renderer.py`: procedural CPU renderer, streamed frame output
- `engine/core/model.py`: CPU-first selector with optional lazy-loaded CogVideoX adapter
- No hosted third-party inference API is called

## Vercel browser renderer (Studio UI)
The deployed React Studio also includes a browser-local Canvas motion-graphics renderer:
- Prompt storyboard planning with scene, mood, action, camera, lighting, depth, visual asset cues, and three planned shot beats.
- Shared cinematic camera push/pan motion, prompt-aware tracking drift, and eased closing shot.
- Phase 4 clip composer bounds output to 6/15/30/60 seconds and labels establishing, action, and closing beats in the rendered clip.
- Phase 5 Studio controls expose render progress, cancel during frame recording, generated-video preview, and download.
- Reference image uploads are limited to 20 MB to avoid browser memory spikes.
- Text-to-video and image-to-video (image-to-video adds camera pan/zoom; it does not synthesize new subject motion).
- 6, 15, 30 and 60 second browser recordings at 18 FPS, with a bounded 1.2 Mbps recorder bitrate to reduce memory and CPU load.
- Aspect-ratio outputs: 16:9 landscape, 9:16 portrait, 1:1 square and 3:2.
- WebM recording with best-effort FFmpeg WASM MP4 conversion; WebM is returned if MP4 conversion fails.
- Browser rendering is performed on the visitor's device and may be slow or memory-constrained for long clips, especially on phones. Cancellation is checked during frame rendering and at conversion boundaries; an in-progress FFmpeg WASM encode cannot be forcibly interrupted until the current operation returns.

This Studio renderer is procedural motion graphics, not photorealistic diffusion video. The optional CPU engine described above is a separate FastAPI rendering service and is not automatically hosted by Vercel.

## Run the web studio
```bash
npm install
npm run dev
```

## Run CPU engine
```bash
cd engine
python -m venv .venv
# activate the environment for your OS
pip install -r requirements-cpu.txt
# Install FFmpeg separately and ensure ffmpeg is on PATH
VIDGEN_RENDER_MODE=cpu uvicorn app:app --host 0.0.0.0 --port 8000
```

Vercel hosts the web frontend; the CPU engine needs a separate reachable machine/server. A Vercel deployment alone does not run persistent video rendering jobs.


## Phase 6–8 browser Studio enhancements
- **Phase 6 — Audio bed:** optional locally synthesized soft ambient tone bed using Web Audio; it is generated in-browser and muxed into MP4 with AAC where supported. This is a simple procedural soundtrack, not speech narration or licensed music. Toggle it Off if a silent clip is desired.
- **Phase 7 — Editing controls:** add an optional 80-character caption overlay and adjust camera pan/zoom intensity from subtle to strong before rendering.
- **Phase 8 — Render optimization:** storyboard interpretation is cached once per render rather than recalculated on every frame; browser streams, audio nodes/context, and reference ImageBitmap are released after recording. The existing frame-count and bitrate limits remain in place, and WebM is retained as fallback if MP4 conversion fails.
- These enhancements are committed to `feature/vercel-browser-renderer`; CI and actual browser audio playback/export still need final confirmation. Rendering is local and device-dependent, especially at 60 seconds on phones or 2 GB RAM systems.
