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

function drawCatMouseScene(ctx, width, height, t, style) {
  // Bright storybook chase scene with animated mouse and cat, built from vector shapes.
  ctx.fillStyle = "#b9e8ff"; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#fff2c4"; ctx.beginPath(); ctx.arc(width * .78, height * .18, height * .09, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#83c86a"; ctx.fillRect(0, height * .68, width, height * .32);
  ctx.fillStyle = "#4f9b49"; ctx.beginPath(); ctx.ellipse(width*.5,height*.78,width*.62,height*.2,0,0,Math.PI*2); ctx.fill();
  // Little mouse scurries ahead, bobbing as it runs.
  const mx = width * (.27 + .22 * t), my = height * (.64 + .018 * Math.sin(t * 24));
  ctx.save(); ctx.translate(mx,my); ctx.scale(.82, .82);
  ctx.strokeStyle="#c6a4a0"; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(-18,8); ctx.quadraticCurveTo(-42,18,-48,2); ctx.stroke();
  ctx.fillStyle="#aeb7c4"; ctx.beginPath(); ctx.ellipse(0,0,21,14,0,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(15,-11,10,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#e8a0ad"; ctx.beginPath(); ctx.arc(11,-19,5,0,Math.PI*2); ctx.arc(22,-18,5,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(19,-12,3,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#202638"; ctx.beginPath(); ctx.arc(20,-12,1.5,0,Math.PI*2); ctx.arc(25,-7,2,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle="#7e8795"; ctx.lineWidth=3; const leg=Math.sin(t*30)*5; ctx.beginPath(); ctx.moveTo(-7,10); ctx.lineTo(-13,17+leg); ctx.moveTo(8,10); ctx.lineTo(14,17-leg); ctx.stroke(); ctx.restore();
  // Cat follows behind with a springy run cycle.
  const cx = width * (.08 + .22 * t), cy = height * (.57 + .025 * Math.sin(t * 20 + 1));
  ctx.save(); ctx.translate(cx,cy);
  ctx.fillStyle="#f28b42"; ctx.beginPath(); ctx.ellipse(0,0,42,26,0,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(30,-17,23,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14,-32); ctx.lineTo(18,-54); ctx.lineTo(31,-36); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(34,-35); ctx.lineTo(49,-51); ctx.lineTo(50,-25); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#ffe0c2"; ctx.beginPath(); ctx.arc(22,-20,7,0,Math.PI*2); ctx.arc(39,-20,7,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#263044"; ctx.beginPath(); ctx.arc(23,-20,3,0,Math.PI*2); ctx.arc(39,-20,3,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#d85b70"; ctx.beginPath(); ctx.moveTo(29,-10); ctx.lineTo(35,-10); ctx.lineTo(32,-6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle="#fff0d8"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(31,-7); ctx.lineTo(8,-2); ctx.moveTo(33,-7); ctx.lineTo(53,-2); ctx.stroke();
  ctx.strokeStyle="#b9672d"; ctx.lineWidth=7; const run=Math.sin(t*22)*10; ctx.beginPath(); ctx.moveTo(-20,17); ctx.lineTo(-29,30+run); ctx.moveTo(7,17); ctx.lineTo(17,30-run); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-38,-2); ctx.quadraticCurveTo(-60,-15,-56,-31); ctx.stroke(); ctx.restore();
  ctx.fillStyle="#17304b"; ctx.font="bold 28px system-ui, sans-serif"; ctx.textAlign="center"; ctx.fillText("CAT & MOUSE CHASE!",width/2,height*.12);
  ctx.font="16px system-ui, sans-serif"; ctx.fillText("A playful animated chase",width/2,height*.17);
}

function drawWaterfallScene(ctx, width, height, t, style) {
  // Scenic forest waterfall with animated water ribbons, mist and foliage.
  const sky=ctx.createLinearGradient(0,0,0,height); sky.addColorStop(0,"#b8e7fa"); sky.addColorStop(1,"#e1f5d9"); ctx.fillStyle=sky; ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#36734b"; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(width*.28,0); ctx.lineTo(width*.35,height*.48); ctx.lineTo(width*.2,height*.72); ctx.lineTo(0,height*.65); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#24583d"; ctx.beginPath(); ctx.moveTo(width,0); ctx.lineTo(width*.72,0); ctx.lineTo(width*.65,height*.43); ctx.lineTo(width*.82,height*.72); ctx.lineTo(width,height*.65); ctx.closePath(); ctx.fill();
  // Waterfall cliff
  ctx.fillStyle="#8b9e9a"; ctx.beginPath(); ctx.moveTo(width*.32,height*.12); ctx.lineTo(width*.68,height*.12); ctx.lineTo(width*.64,height*.61); ctx.lineTo(width*.36,height*.61); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#d8e4dc"; ctx.beginPath(); ctx.moveTo(width*.42,height*.15); ctx.lineTo(width*.58,height*.15); ctx.lineTo(width*.61,height*.61); ctx.lineTo(width*.39,height*.61); ctx.closePath(); ctx.fill();
  // Animated streams flow down the falls
  for(let i=0;i<9;i++){ const x=width*(.405+i*.024); const sway=Math.sin(t*8+i)*4; ctx.strokeStyle=i%2?"#7ed9ef":"#f2ffff"; ctx.lineWidth=3+(i%3); ctx.beginPath(); ctx.moveTo(x,height*.17); ctx.bezierCurveTo(x+sway,height*.3,x-sway,height*.46,x+Math.sin(t*10+i)*5,height*.61); ctx.stroke(); }
  // Pool and moving ripples
  ctx.fillStyle="#4caec7"; ctx.beginPath(); ctx.ellipse(width*.5,height*.72,width*.34,height*.16,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#9de9f4"; for(let i=0;i<6;i++){ctx.beginPath();ctx.ellipse(width*(.35+i*.06),height*.71,20+((t*30+i*7)%18),3,0,0,Math.PI*2);ctx.fill();}
  // Forest foliage as leafy clusters framing scene
  for(let side=0;side<2;side++){for(let i=0;i<16;i++){const x=side?width*(.72+i*.02):width*(.04+i*.018);const y=height*(.12+(i%6)*.11);ctx.fillStyle=["#1f663d","#34854b","#56a45b"][i%3];ctx.beginPath();ctx.arc(x,y,15+(i%4)*5,0,Math.PI*2);ctx.fill();}}
  // Foreground grass, rocks and soft spray
  ctx.fillStyle="#286442";ctx.fillRect(0,height*.83,width,height*.17);
  ctx.fillStyle="#8fa4a0";ctx.beginPath();ctx.ellipse(width*.25,height*.82,35,18,0,0,Math.PI*2);ctx.ellipse(width*.74,height*.83,42,20,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#ffffff55";for(let i=0;i<22;i++){const x=(i*37+t*18)%width,y=height*(.62+((i*13)%22)/100);ctx.beginPath();ctx.arc(x,y,1.5+(i%3),0,Math.PI*2);ctx.fill();}
  ctx.fillStyle="#163e30";ctx.font="bold 25px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText("FOREST WATERFALL",width/2,height*.08);
}

// Lightweight local prompt planner: extracts scene, subjects, mood and motion
// from natural-language requests, then selects a matching visual composition.
function planPrompt(prompt) {
  const p = prompt.toLowerCase();
  const has = (...terms) => terms.some(term => p.includes(term));
  const scene = has("waterfall","water fall","forest","green trees","nature","natural") ? "waterfall"
    : has("cat","mouse","kitten","tom and jerry") ? "catmouse"
    : has("space","planet","galaxy","astronaut","rocket","stars") ? "space"
    : has("ocean","sea","beach","underwater","fish","wave") ? "ocean"
    : has("city","street","buildings","skyscraper","traffic") ? "city"
    : has("car","race","racing","vehicle") ? "car"
    : has("flower","garden","butterfly","plants") ? "garden"
    : has("sunset","sunrise","sun","sky","cloud") ? "sky"
    : has("mountain","hills","snow","landscape") ? "mountain"
    : "abstract";
  const motion = has("run","running","chase","chasing","fly","flying","fall","falling","flow","flowing","waterfall","wave","waves","moving","motion","animation","animated","dance","dancing","spin","spinning","race","racing");
  const mood = has("happy","cute","playful","fun") ? "playful" : has("dark","scary","horror","mysterious") ? "dark" : has("dream","magic","fantasy","beautiful") ? "dreamy" : "cinematic";
  return { scene, motion, mood, subjects: p.split(/[^a-z]+/).filter(Boolean).slice(0, 12) };
}

function drawPromptScene(ctx, width, height, t, plan, prompt, style) {
  const p = plan.scene;
  if (p === "waterfall") { drawWaterfallScene(ctx,width,height,t,style); return; }
  if (p === "catmouse") { drawCatMouseScene(ctx,width,height,t,style); return; }
  const palettesByScene = {
    space:["#030719","#182c62","#a9d9ff"], ocean:["#064c71","#13a3b7","#c5f6ff"],
    city:["#18223c","#465c7d","#ffd27b"], car:["#15243b","#3a506e","#f5ba57"],
    garden:["#b5e8c7","#4b9c62","#ffd66e"], sky:["#f6a77a","#7e83bc","#fff0bb"],
    mountain:["#6ba8d5","#2c5277","#f4e8c9"], abstract:["#07142d","#315d91","#f0ac67"]
  };
  const [a,b,accent]=palettesByScene[p]||palettesByScene.abstract;
  const g=ctx.createLinearGradient(0,0,0,height);g.addColorStop(0,a);g.addColorStop(1,b);ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
  if(p==="space"){
    for(let i=0;i<90;i++){const x=(i*83)%width,y=(i*47)%height;ctx.fillStyle="#ffffff"+(i%3?"aa":"ff");ctx.beginPath();ctx.arc(x,y,1+(i%3),0,Math.PI*2);ctx.fill();}
    ctx.fillStyle=accent;ctx.beginPath();ctx.arc(width*(.5+.04*Math.sin(t*5)),height*.43,height*.19,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#9bc9ff";ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(width*.5,height*.43,height*.28,height*.09,t*.5,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle="#e8f5ff";ctx.font="bold 23px system-ui";ctx.textAlign="center";ctx.fillText("EXPLORE THE COSMOS",width/2,height*.12);
  } else if(p==="ocean"){
    ctx.fillStyle="#06415b";ctx.fillRect(0,height*.55,width,height*.45);
    for(let i=0;i<12;i++){const y=height*(.52+i*.035),x=((t*width*.45+i*67)%width);ctx.strokeStyle=i%2?"#8ce6ee":"#d0fbff";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+35,y-12,x+70,y);ctx.stroke();}
    ctx.fillStyle=accent;ctx.beginPath();ctx.arc(width*.75,height*.3,height*.09,0,Math.PI*2);ctx.fill();
  } else if(p==="city"){
    ctx.fillStyle="#111c31";ctx.fillRect(0,height*.48,width,height*.52);
    for(let i=0;i<12;i++){const x=i*width/12,w=width/16,h=height*(.18+(i%5)*.07);ctx.fillStyle=i%2?"#263d5c":"#344968";ctx.fillRect(x,height*.5-h,w,h);for(let j=0;j<5;j++){ctx.fillStyle="#ffd57a";ctx.fillRect(x+5,height*.5-h+8+j*12,4,5);}}
    ctx.fillStyle="#f4c56d";ctx.beginPath();ctx.arc(width*.75,height*.22,height*.07,0,Math.PI*2);ctx.fill();
  } else if(p==="car"){
    ctx.fillStyle="#1b2a3c";ctx.fillRect(0,height*.65,width,height*.35);ctx.strokeStyle="#d7dce2";ctx.setLineDash([25,20]);ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,height*.82);ctx.lineTo(width,height*.82);ctx.stroke();ctx.setLineDash([]);
    const x=width*(.15+.65*t);ctx.fillStyle=accent;ctx.beginPath();ctx.moveTo(x-55,height*.65);ctx.lineTo(x-35,height*.53);ctx.lineTo(x+30,height*.53);ctx.lineTo(x+55,height*.65);ctx.closePath();ctx.fill();ctx.fillRect(x-60,height*.65,120,24);ctx.fillStyle="#111827";ctx.beginPath();ctx.arc(x-35,height*.71,13,0,Math.PI*2);ctx.arc(x+38,height*.71,13,0,Math.PI*2);ctx.fill();
  } else if(p==="garden"){
    ctx.fillStyle="#3d8c4c";ctx.fillRect(0,height*.68,width,height*.32);for(let i=0;i<14;i++){const x=i*width/14,y=height*(.28+(i%4)*.08);ctx.strokeStyle="#2e7443";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,height*.7);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=["#f8a5c2","#ffd86d","#a6c7ff"][i%3];for(let k=0;k<5;k++){ctx.beginPath();ctx.arc(x+Math.cos(k*1.25)*12,y+Math.sin(k*1.25)*12,8,0,Math.PI*2);ctx.fill();}}
  } else if(p==="sky"){
    ctx.fillStyle=accent;ctx.beginPath();ctx.arc(width*(.72+.03*Math.sin(t*3)),height*.35,height*.13,0,Math.PI*2);ctx.fill();for(let i=0;i<5;i++){ctx.fillStyle="#ffffff88";ctx.beginPath();ctx.ellipse(width*(.12+i*.2),height*(.3+(i%2)*.13),42,15,0,0,Math.PI*2);ctx.fill();}
  } else if(p==="mountain"){
    ctx.fillStyle="#263e57";ctx.beginPath();ctx.moveTo(0,height*.75);ctx.lineTo(width*.25,height*.25);ctx.lineTo(width*.48,height*.72);ctx.lineTo(width*.7,height*.2);ctx.lineTo(width,height*.75);ctx.lineTo(width,height);ctx.lineTo(0,height);ctx.fill();ctx.fillStyle="#e8f5ff";ctx.beginPath();ctx.moveTo(width*.25,height*.25);ctx.lineTo(width*.18,height*.4);ctx.lineTo(width*.28,height*.37);ctx.lineTo(width*.35,height*.48);ctx.closePath();ctx.fill();
  } else {
    const x=width*(.5+.15*Math.sin(t*6)),y=height*(.48+.1*Math.cos(t*5));ctx.fillStyle=accent;ctx.beginPath();ctx.arc(x,y,height*.16,0,Math.PI*2);ctx.fill();for(let i=0;i<8;i++){ctx.strokeStyle=accent+"88";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,height*(.2+i*.04),t+i,t+i+1.2);ctx.stroke();}
  }
  const headline=plan.subjects.slice(0,5).join(" ").toUpperCase()||"YOUR STORY";
  ctx.fillStyle="#ffffffdd";ctx.font="bold 22px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText(headline,width/2,height*.1,width*.9);
  ctx.fillStyle="#ffffff99";ctx.font="14px system-ui,sans-serif";ctx.fillText(plan.mood.toUpperCase()+" / "+style.toUpperCase(),width/2,height*.94);
}

function drawFrame(ctx, width, height, prompt, style, seconds, t) {
  const promptPlan = planPrompt(prompt);
  drawPromptScene(ctx, width, height, t, promptPlan, prompt, style);
  return;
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
  canvas.height = 426;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Could not create the video canvas in this browser.");

  const stream = canvas.captureStream(12);
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9" : "video/webm";
  let recorder;
  let webm;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1800000 });
    const chunks = [];
    const finished = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      recorder.onerror = () => reject(new Error("Browser video recording failed. Try a shorter clip or another browser."));
    });

    recorder.start(500);
    const frames = Math.max(24, duration * 12);
    for (let frame = 0; frame < frames; frame++) {
      const t = frame / frames;
      drawFrame(ctx, canvas.width, canvas.height, prompt, style, duration, t);
      onProgress?.(Math.round((frame / frames) * 65), "Rendering motion graphics locally in your browser…");
      await new Promise(resolve => setTimeout(resolve, 1000 / 12));
    }
    if (recorder.state !== "inactive") recorder.stop();
    webm = await finished;
  } catch (error) {
    if (recorder && recorder.state !== "inactive") {
      try { recorder.stop(); } catch { /* already stopped */ }
    }
    throw error;
  } finally {
    stream.getTracks().forEach(track => track.stop());
  }

  onProgress?.(68, "Converting the finished video to MP4…");
  const ffmpeg = new FFmpeg();
  const base = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";
  let loaded = false;
  try {
    await ffmpeg.load({
      coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
    });
    loaded = true;
    await ffmpeg.writeFile("input.webm", new Uint8Array(await webm.arrayBuffer()));
    const exitCode = await ffmpeg.exec(["-i", "input.webm", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "output.mp4"]);
    if (exitCode !== 0) throw new Error("MP4 conversion failed. Please try a shorter clip.");
    const data = await ffmpeg.readFile("output.mp4");
    onProgress?.(100, "MP4 is ready to download.");
    return new Blob([data], { type: "video/mp4" });
  } catch (error) {
    // MP4 conversion can fail on mobile due to network restrictions or memory limits.
    // Preserve the completed recording and return WebM rather than losing the video.
    onProgress?.(100, "MP4 conversion unavailable — preparing your WebM download…");
    if (!(webm instanceof Blob) || webm.size === 0) {
      const detail = error?.message || "Unknown conversion error.";
      throw new Error(`MP4 conversion failed and no browser recording is available. ${detail}`);
    }
    return new Blob([webm], { type: "video/webm" });
  } finally {
    if (loaded) {
      try { await ffmpeg.deleteFile("input.webm"); } catch { /* temporary file cleanup */ }
      try { await ffmpeg.deleteFile("output.mp4"); } catch { /* temporary file cleanup */ }
    }
    ffmpeg.terminate();
  }
}
