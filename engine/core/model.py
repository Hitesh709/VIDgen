"""Local-only Diffusers video execution. No hosted inference API is used."""
import inspect
import os
from pathlib import Path
from threading import Lock

import imageio
import numpy as np
import torch
from diffusers import DiffusionPipeline


class LocalVideoModel:
    def __init__(self):
        self.pipeline = None
        self.lock = Lock()

    def load(self):
        if self.pipeline is not None:
            return self.pipeline
        model_path = os.getenv("VIDGEN_MODEL_PATH", "").strip()
        if not model_path:
            raise RuntimeError("VIDGEN_MODEL_PATH is not configured. Install model weights locally.")
        path = Path(model_path).expanduser().resolve()
        if not path.is_dir():
            raise RuntimeError(f"Local model directory does not exist: {path}")
        device = os.getenv("VIDGEN_DEVICE", "cuda")
        if device == "cuda" and not torch.cuda.is_available():
            raise RuntimeError("CUDA GPU is not available on this machine.")
        dtype = torch.float16 if device == "cuda" else torch.float32
        self.pipeline = DiffusionPipeline.from_pretrained(
            str(path), torch_dtype=dtype, local_files_only=True
        )
        self.pipeline.to(device)
        return self.pipeline

    @staticmethod
    def _to_frames(result):
        frames = getattr(result, "frames", None)
        if frames is None:
            frames = getattr(result, "videos", None)
        if frames is None:
            raise RuntimeError(
                "The selected local model returned no video frames. "
                "A model-specific adapter is required for this architecture."
            )

        if isinstance(frames, torch.Tensor):
            tensor = frames.detach().float().cpu()
            if tensor.ndim == 5:
                tensor = tensor[0]
                if tensor.shape[0] in (1, 3, 4):
                    tensor = tensor.permute(1, 2, 3, 0)
            elif tensor.ndim != 4:
                raise RuntimeError(f"Unsupported video tensor shape: {tuple(tensor.shape)}")
            frames = list(tensor.numpy())

        if isinstance(frames, (list, tuple)) and frames and isinstance(frames[0], (list, tuple)):
            frames = frames[0]

        converted = []
        for frame in frames:
            if isinstance(frame, torch.Tensor):
                frame = frame.detach().float().cpu().numpy()
            frame = np.asarray(frame)
            if frame.ndim == 3 and frame.shape[0] in (1, 3, 4) and frame.shape[-1] not in (1, 3, 4):
                frame = np.transpose(frame, (1, 2, 0))
            if frame.dtype != np.uint8:
                if frame.max(initial=0) <= 1.0:
                    frame = frame * 255.0
                frame = np.clip(frame, 0, 255).astype(np.uint8)
            if frame.ndim == 3 and frame.shape[-1] == 4:
                frame = frame[:, :, :3]
            converted.append(frame)
        if not converted:
            raise RuntimeError("The selected local model returned an empty frame sequence.")
        return converted

    def render(self, prompt, duration_seconds, aspect_ratio, style, output_path: Path):
        with self.lock:
            pipeline = self.load()
            available = inspect.signature(pipeline.__call__).parameters
            frame_count = max(8, min(120, duration_seconds * 8))
            dimensions = {"16:9": (832, 480), "9:16": (480, 832), "1:1": (640, 640)}
            width, height = dimensions.get(aspect_ratio, dimensions["16:9"])
            styled_prompt = (
                f"{prompt.strip()}, {style.lower()} visual style, "
                "coherent motion, consistent subjects"
            )
            kwargs = {"prompt": styled_prompt}
            for key, value in {
                "num_frames": frame_count,
                "num_inference_steps": 30,
                "guidance_scale": 6.0,
                "width": width,
                "height": height,
            }.items():
                if key in available:
                    kwargs[key] = value
            result = pipeline(**kwargs)
            frames = self._to_frames(result)
            output_path.parent.mkdir(parents=True, exist_ok=True)
            imageio.mimsave(
                str(output_path), frames, fps=8, codec="libx264", macro_block_size=16
            )
            return output_path
