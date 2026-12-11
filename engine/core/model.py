"""CogVideoX-2B local-only video adapter for VIDgen Engine v0.1."""
import inspect
import os
from pathlib import Path
from threading import Lock

import imageio
import numpy as np
import torch
from diffusers import CogVideoXPipeline


class LocalVideoModel:
    MODEL_ID = "zai-org/CogVideoX-2b"
    FRAME_COUNT = 49
    FPS = 8

    def __init__(self):
        self.pipeline = None
        self.lock = Lock()

    def load(self):
        if self.pipeline is not None:
            return self.pipeline
        model_path = os.getenv("VIDGEN_MODEL_PATH", "").strip()
        if not model_path:
            raise RuntimeError(
                "VIDGEN_MODEL_PATH is not configured. Download CogVideoX-2B weights "
                "to local GPU storage and set this path."
            )
        path = Path(model_path).expanduser().resolve()
        if not path.is_dir():
            raise RuntimeError(f"Local model directory does not exist: {path}")
        device = os.getenv("VIDGEN_DEVICE", "cuda")
        if device == "cuda" and not torch.cuda.is_available():
            raise RuntimeError("CUDA GPU is not available on this machine.")
        dtype = torch.float16 if device == "cuda" else torch.float32
        self.pipeline = CogVideoXPipeline.from_pretrained(
            str(path),
            torch_dtype=dtype,
            local_files_only=True,
        )
        if device == "cuda":
            # Offload model components between CPU and GPU to fit free-tier GPUs.
            self.pipeline.enable_model_cpu_offload()
            self.pipeline.vae.enable_tiling()
        else:
            self.pipeline.to(device)
        return self.pipeline

    @staticmethod
    def _frames_to_uint8(frames):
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
            raise RuntimeError("CogVideoX returned an empty frame sequence.")
        return converted

    def render(self, prompt, duration_seconds, aspect_ratio, style, output_path: Path):
        if duration_seconds != 6 or aspect_ratio != "3:2":
            raise RuntimeError("VIDgen Engine v0.1 supports a 6-second, native 3:2 CogVideoX clip.")
        with self.lock:
            pipeline = self.load()
            kwargs = {
                "prompt": (
                    f"{prompt.strip()}, {style.lower()} visual style, "
                    "coherent motion, consistent subjects"
                ),
                "num_frames": self.FRAME_COUNT,
                "num_inference_steps": int(os.getenv("VIDGEN_INFERENCE_STEPS", "30")),
                "guidance_scale": 6.0,
            }
            # CogVideoX-2B uses its native 720x480 resolution; do not override it.
            result = pipeline(**kwargs)
            frames = self._frames_to_uint8(result.frames[0])
            output_path.parent.mkdir(parents=True, exist_ok=True)
            imageio.mimsave(
                str(output_path),
                frames,
                fps=self.FPS,
                codec="libx264",
                macro_block_size=16,
            )
            return output_path
