"""VIDgen CPU-first renderer: lightweight animated scene cards, no ML/GPU runtime.

This mode makes prompt-driven motion-graphic/story videos with procedural backgrounds,
camera drift, scene titles and captions. It is a CPU rendering fallback, not diffusion
or photorealistic AI-generated footage.
"""
import math
import os
import re
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

WIDTH = int(os.getenv("VIDGEN_CPU_WIDTH", "640"))
HEIGHT = int(os.getenv("VIDGEN_CPU_HEIGHT", "360"))
FPS = int(os.getenv("VIDGEN_CPU_FPS", "8"))


def _font(size):
    for name in ("DejaVuSans.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def _wrap(text, limit=42):
    words = text.split()
    lines, line = [], ""
    for word in words:
        candidate = (line + " " + word).strip()
        if len(candidate) > limit and line:
            lines.append(line)
            line = word
        else:
            line = candidate
    if line:
        lines.append(line)
    return lines[:4]


def _scene_color(prompt, index):
    palettes = [
        ((9, 20, 48), (55, 92, 145), (240, 172, 103)),
        ((22, 38, 35), (67, 117, 83), (218, 190, 116)),
        ((33, 18, 51), (103, 62, 127), (231, 133, 164)),
        ((12, 36, 50), (54, 111, 134), (133, 213, 210)),
    ]
    return palettes[(sum(prompt.encode("utf-8")) + index) % len(palettes)]


def _frame(prompt, scene, scene_count, local_t, style, width=WIDTH, height=HEIGHT):
    top, mid, glow = _scene_color(prompt, scene)
    im = Image.new("RGB", (width, height))
    px = im.load()
    for y in range(height):
        t = y / max(1, height - 1)
        c = tuple(int(top[k] * (1 - t) + mid[k] * t) for k in range(3))
        for x in range(width):
            px[x, y] = c
    draw = ImageDraw.Draw(im, "RGBA")
    # Atmospheric glow and layered, slowly drifting abstract landscape.
    cx = int(width * (0.68 + 0.06 * math.sin(local_t * math.pi * 2)))
    cy = int(height * 0.28)
    for radius in range(130, 0, -5):
        alpha = max(1, int(2.0 * (130 - radius)))
        draw.ellipse((cx-radius, cy-radius, cx+radius, cy+radius),
                    fill=(*glow, min(90, alpha)))
    drift = int(18 * math.sin(local_t * math.pi * 2))
    draw.polygon([(0, height*.65), (width*.2, height*.42),
                  (width*.42, height*.68), (width*.7, height*.38),
                  (width, height*.62), (WIDTH, HEIGHT), (0, HEIGHT)],
                 fill=(12, 20, 32, 210))
    draw.polygon([(0, height*.78), (width*.25, height*.56+drift),
                  (width*.55, height*.77), (width*.8, height*.53-drift),
                  (WIDTH, height*.72), (WIDTH, HEIGHT), (0, HEIGHT)],
                 fill=(5, 12, 24, 235))
    # Editorial overlay: readable prompt scene beats, title, scene number.
    title = prompt.strip()
    lines = _wrap(title, 39)
    y0 = int(height * .12)
    draw.rounded_rectangle((28, y0-12, width-28, y0+len(lines)*34+25),
                           radius=14, fill=(0,0,0,72), outline=(255,255,255,45))
    font = _font(25)
    for i, line in enumerate(lines):
        draw.text((46, y0+i*34), line, font=font, fill=(255,255,255,245))
    small = _font(14)
    draw.text((30, height-34), f"VIDGEN  /  {style.upper()}  /  SCENE {scene+1:02d}",
              font=small, fill=(255,255,255,190))
    return im


def render_cpu(prompt, duration_seconds, aspect_ratio, style, output_path: Path):
    if duration_seconds not in (6, 15, 30, 60):
        raise ValueError("CPU mode supports 6, 15, 30 or 60 seconds.")
    if aspect_ratio not in ("3:2", "16:9"):
        raise ValueError("CPU mode supports 3:2 or 16:9 aspect ratio.")
    width = WIDTH - (WIDTH % 2)
    height = int(round(width / (3 / 2 if aspect_ratio == "3:2" else 16 / 9)))
    height -= height % 2
    output_path.parent.mkdir(parents=True, exist_ok=True)
    # Stream one frame at a time to FFmpeg: memory use stays bounded.
    cmd = ["ffmpeg", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", f"{width}x{height}", "-r", str(FPS), "-i", "-",
           "-an", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "25",
           "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(output_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL,
                            stderr=subprocess.PIPE)
    scenes = max(1, math.ceil(duration_seconds / 6))
    total = duration_seconds * FPS
    try:
        for frame_no in range(total):
            scene = min(scenes - 1, frame_no // max(1, total // scenes))
            local_t = (frame_no % max(1, total // scenes)) / max(1, total // scenes)
            frame = _frame(prompt, scene, scenes, local_t, style, width, height)
            proc.stdin.write(frame.tobytes())
        proc.stdin.close()
        error = proc.stderr.read().decode("utf-8", "replace")
        code = proc.wait()
        if code:
            raise RuntimeError("FFmpeg CPU render failed: " + error[-800:])
    finally:
        if proc.poll() is None:
            proc.kill()
    return output_path
