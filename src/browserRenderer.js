/**
 * Local browser-side VIDgen renderer for Vercel-hosted Studio.
 * Draws prompt-led motion graphics on Canvas, records WebM, then converts to MP4
 * with single-thread ffmpeg.wasm. No separate render server or API secrets required.
 */
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";

const palettes = [
  ["#07142d", "#315d91", "#f0ac67"],
  ["#162623", "#437553", "#dabe74"],
  ["#211233", "#673e7f", "#e785a4"],
  ["#0c2432", "#366f86", "#85d5d2"],
];

function paletteFor(prompt) {
  const hash = [...prompt].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return palettes[hash % palettes.length];
}

function drawFrame(ctx, width, height, prompt, style, seconds, t) {
  const [top, mid, glow] = paletteFor(prompt);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, mid);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const cx = width * (0.68 + 0.055 * Math.sin(t * Math.PI * 2));
  const cy = height * 0.28;
  const radius = height * 0.27;
  const light = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
  light.addColorStop(0, glow + "bb");
  light.addColorStop(1, glow + "00");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  const drift = height * 0.04 * Math.sin(t * Math.PI * 2);
  ctx.fillStyle = "#0c1420d9";
  ctx.beginPath();
  ctx.moveTo(0, height * .65);
  ctx.lineTo(width * .2, height * .42);
  ctx.lineTo(width * .42, height * .68);
  ctx.lineTo(width * .7, height * .38);
  ctx.lineTo(width, height * .62);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#050c18f2";
  ctx.beginPath();
  ctx.moveTo(0, height * .78);
  ctx.lineTo(width * .25, height * .56 + drift);
  ctx.lineTo(width * .55, height * .77);
  ctx.lineTo(width * .8, height * .53 - drift);
  ctx.lineTo(width, height * .72);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  const words = prompt.trim().split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? line + " " + word : word;
    if (next.length > 36 && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 4);
  const boxY = height * .1;
  ctx.fillStyle = "#00000065";
  ctx.beginPath();
  ctx.roundRect(width * .045, boxY, width * .91, shown.length * height * .075 + height * .09, 16);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 ${Math.round(height * .055)}px system-ui, sans-serif`;
  ctx.textBaseline = "top";
  shown.forEach((text, i) => ctx.fillText(text, width * .075, boxY + height * .035 + i * height * .075, width * .84));

  ctx.fillStyle = "#ffffffbb";
  ctx.font = `500 ${Math.round(height * .026)}px system-ui, sans-serif`;
  ctx.fillText(`VIDGEN / ${style.toUpperCase()} / ${Math.floor(seconds * t / 6) + 1}`, width * .05, height * .92);
}

export async function renderInBrowser({ prompt, duration, style, onProgress }) {
  if (!("MediaRecorder" in window) || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error("This browser doesn't support local video recording. Please use an updated Chrome or Edge browser.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 426; // 3:2 output to match Studio aspect-ratio setting
  const ctx = canvas.getContext("2d", { alpha: false });
  const stream = canvas.captureStream(12);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9" : "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1800000 });
  const chunks = [];
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  const finished = new Promise((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    recorder.onerror = () => reject(new Error("Browser video recording failed."));
  });
  recorder.start(500);
  const frames = Math.max(24, duration * 12);
  const start = performance.now();
  for (let frame = 0; frame < frames; frame++) {
    const t = frame / frames;
    drawFrame(ctx, canvas.width, canvas.height, prompt, style, duration, t);
    onProgress?.(Math.round((frame / frames) * 65), "Rendering scenes locally in your browser…");
    await new Promise(resolve => setTimeout(resolve, 1000 / 12));
  }
  recorder.stop();
  stream.getTracks().forEach(track => track.stop());
  const webm = await finished;
  onProgress?.(68, "Converting the finished video to MP4…");

  const ffmpeg = new FFmpeg();
  const base = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";
  await ffmpeg.load({
    coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
    wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
  });
  await ffmpeg.writeFile("input.webm", new Uint8Array(await webm.arrayBuffer()));
  await ffmpeg.exec(["-i", "input.webm", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "output.mp4"]);
  const data = await ffmpeg.readFile("output.mp4");
  await ffmpeg.deleteFile("input.webm");
  await ffmpeg.deleteFile("output.mp4");
  ffmpeg.terminate();
  onProgress?.(100, "MP4 is ready to download.");
  return new Blob([data], { type: "video/mp4" });
}
