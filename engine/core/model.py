"""Local-only video model adapter. No hosted inference API is used."""
import inspect
import os
from pathlib import Path
from threading import Lock

import torch
from diffusers import DiffusionPipeline
import imageio


class LocalVideoModel:
    def __init__(self):
        self.pipeline = None
        self.lock = Lock()

    def load(self):
        if self.pipeline is not None:
            return self.pipeline
        model_path = os.getenv("VIDGEN_MODEL_PATH", "").strip()
        if not model_path:
            raise RuntimeError("VIDGEN_MODEL_PATH is not configured. Install model weights on this GPU server.")
        path = Path(model_path).expanduser().resolve()
        if not path.is_dir():
            raise RuntimeError(f"Local model directory does not exist: {path}")
        device = os.getenv("VIDGEN_DEVICE", "cuda")
        if device == "cuda" and not torch.cuda.is_available():
            raise RuntimeError("CUDA GPU is not available on this machine.")
        dtype = torch.float16 if device == "cuda" else torch.float32
        # local_files_only prevents accidental downloads or external model calls.
        self.pipeline = DiffusionPipeline.from_pretrained(
            str(path), torch_dtype=dtype, local_files_only=True
        )
        self.pipeline.to(device)
        return self.pipeline

    def render(self, prompt: str, duration_seconds: int, output_path: Path):
        with self.lock:
            pipeline = self.load()
            signature = inspect.signature(pipeline.__call__)
            available = signature.parameters
            frames = max(8, min(96, duration_seconds * 8))
            kwargs = {"prompt": prompt}
            if "num_frames" in available:
                kwargs["num_frames"] = frames
            if "num_inference_steps" in available:
                kwargs["num_inference_steps"] = 30
            if "guidance_scale" in available:
                kwargs["guidance_scale"] = 6.0
            result = pipeline(**kwargs)
            frame_data = getattr(result, "frames", None)
            if frame_data is None:
                frame_data = getattr(result, "videos", None)
            if frame_data is None:
                raise RuntimeError(
                    "The selected local model did not return video frames in a supported format. "
                    "Add a model-specific adapter under engine/adapters/."
                )
            if isinstance(frame_data, (list, tuple)) and frame_data and isinstance(frame_data[0], (list, tuple)):
                frame_data = frame_data[0]
            output_path.parent.mkdir(parents=True, exist_ok=True)
            imageio.mimsave(str(output_path), list(frame_data), fps=8, codec="libx264")
            return output_path
