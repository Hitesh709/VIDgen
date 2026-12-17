"""VIDgen selectable local renderer. CPU mode is the low-memory default."""
import os
from pathlib import Path
from threading import Lock

class LocalVideoModel:
    def __init__(self):
        self.pipeline = None
        self.lock = Lock()

    def render(self, prompt, duration_seconds, aspect_ratio, style, output_path: Path):
        mode = os.getenv("VIDGEN_RENDER_MODE", "cpu").strip().lower()
        with self.lock:
            if mode == "cpu":
                from core.cpu_renderer import render_cpu
                return render_cpu(prompt, duration_seconds, aspect_ratio, style, output_path)
            if mode != "diffusion":
                raise RuntimeError("VIDGEN_RENDER_MODE must be cpu or diffusion.")
            import torch
            from diffusers import CogVideoXPipeline
            if self.pipeline is None:
                model_path = os.getenv("VIDGEN_MODEL_PATH", "").strip()
                if not model_path or not Path(model_path).is_dir():
                    raise RuntimeError("Set VIDGEN_MODEL_PATH to local CogVideoX weights.")
                device = os.getenv("VIDGEN_DEVICE", "cuda")
                if device == "cuda" and not torch.cuda.is_available():
                    raise RuntimeError("CUDA GPU is unavailable. Use VIDGEN_RENDER_MODE=cpu.")
                dtype = torch.float16 if device == "cuda" else torch.float32
                self.pipeline = CogVideoXPipeline.from_pretrained(
                    str(Path(model_path).expanduser().resolve()),
                    torch_dtype=dtype, local_files_only=True)
                if device == "cuda":
                    self.pipeline.enable_model_cpu_offload()
                    self.pipeline.vae.enable_tiling()
                else:
                    self.pipeline.to(device)
            if duration_seconds != 6 or aspect_ratio != "3:2":
                raise RuntimeError("Diffusion mode supports 6s, 3:2 clips only.")
            import imageio
            import numpy as np
            kwargs = {"prompt": f"{prompt.strip()}, {style.lower()} style, coherent motion",
                      "num_frames": 49,
                      "num_inference_steps": int(os.getenv("VIDGEN_INFERENCE_STEPS", "10")),
                      "guidance_scale": 6.0}
            result = self.pipeline(**kwargs)
            frames = []
            for frame in result.frames[0]:
                frame = np.asarray(frame)
                if frame.dtype != np.uint8:
                    frame = np.clip(frame * 255 if frame.max(initial=0) <= 1 else frame, 0, 255).astype(np.uint8)
                frames.append(frame)
            output_path.parent.mkdir(parents=True, exist_ok=True)
            imageio.mimsave(str(output_path), frames, fps=8, codec="libx264")
            return output_path
