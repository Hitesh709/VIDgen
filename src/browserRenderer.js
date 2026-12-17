/**
 * Local browser-side VIDgen renderer for Vercel-hosted Studio.
 * Draws prompt-led motion graphics on Canvas, records WebM, then converts to MP4
 * with single-thread ffmpeg.wasm. No separate render server or API secrets required.
 */
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";
import { planStoryboard } from "./promptPlanner.js";
import { getCanvasDimensions } from "./renderDimensions.js";
import { getRenderSettings } from "./renderConfig.js";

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

function drawCatMouseScene(ctx, width, height, t, style, elapsed = 0) {
  // Bright storybook chase scene with animated mouse and cat, built from vector shapes.
  ctx.fillStyle = "#b9e8ff"; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#fff2c4"; ctx.beginPath(); ctx.arc(width * .78, height * .18, height * .09, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#83c86a"; ctx.fillRect(0, height * .68, width, height * .32);
  ctx.fillStyle = "#4f9b49"; ctx.beginPath(); ctx.ellipse(width*.5,height*.78,width*.62,height*.2,0,0,Math.PI*2); ctx.fill();
  // Little mouse scurries ahead, bobbing as it runs.
  const chaseT = (elapsed % 5.5) / 5.5;
  const mx = width * (.27 + .22 * chaseT), my = height * (.64 + .018 * Math.sin(elapsed * 9));
  ctx.save(); ctx.translate(mx,my); ctx.scale(.82, .82);
  ctx.strokeStyle="#c6a4a0"; ctx.lineWidth=5; ctx.beginPath(); ctx.moveTo(-18,8); ctx.quadraticCurveTo(-42,18,-48,2); ctx.stroke();
  ctx.fillStyle="#aeb7c4"; ctx.beginPath(); ctx.ellipse(0,0,21,14,0,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(15,-11,10,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#e8a0ad"; ctx.beginPath(); ctx.arc(11,-19,5,0,Math.PI*2); ctx.arc(22,-18,5,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#fff"; ctx.beginPath(); ctx.arc(19,-12,3,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#202638"; ctx.beginPath(); ctx.arc(20,-12,1.5,0,Math.PI*2); ctx.arc(25,-7,2,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle="#7e8795"; ctx.lineWidth=3; const leg=Math.sin(elapsed*18)*5; ctx.beginPath(); ctx.moveTo(-7,10); ctx.lineTo(-13,17+leg); ctx.moveTo(8,10); ctx.lineTo(14,17-leg); ctx.stroke(); ctx.restore();
  // Cat follows behind with a springy run cycle.
  const cx = width * (.08 + .22 * chaseT), cy = height * (.57 + .025 * Math.sin(elapsed * 7 + 1));
  ctx.save(); ctx.translate(cx,cy);
  ctx.fillStyle="#f28b42"; ctx.beginPath(); ctx.ellipse(0,0,42,26,0,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(30,-17,23,0,Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14,-32); ctx.lineTo(18,-54); ctx.lineTo(31,-36); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(34,-35); ctx.lineTo(49,-51); ctx.lineTo(50,-25); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#ffe0c2"; ctx.beginPath(); ctx.arc(22,-20,7,0,Math.PI*2); ctx.arc(39,-20,7,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#263044"; ctx.beginPath(); ctx.arc(23,-20,3,0,Math.PI*2); ctx.arc(39,-20,3,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#d85b70"; ctx.beginPath(); ctx.moveTo(29,-10); ctx.lineTo(35,-10); ctx.lineTo(32,-6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle="#fff0d8"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(31,-7); ctx.lineTo(8,-2); ctx.moveTo(33,-7); ctx.lineTo(53,-2); ctx.stroke();
  ctx.strokeStyle="#b9672d"; ctx.lineWidth=7; const run=Math.sin(elapsed*16)*10; ctx.beginPath(); ctx.moveTo(-20,17); ctx.lineTo(-29,30+run); ctx.moveTo(7,17); ctx.lineTo(17,30-run); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-38,-2); ctx.quadraticCurveTo(-60,-15,-56,-31); ctx.stroke(); ctx.restore();
  ctx.fillStyle="#17304b"; ctx.font="bold 28px system-ui, sans-serif"; ctx.textAlign="center"; ctx.fillText("CAT & MOUSE CHASE!",width/2,height*.12);
  ctx.font="16px system-ui, sans-serif"; ctx.fillText("A playful animated chase",width/2,height*.17);
}

function drawWaterfallScene(ctx, width, height, t, style, elapsed = 0) {
  // Scenic forest waterfall with animated water ribbons, mist and foliage.
  const sky=ctx.createLinearGradient(0,0,0,height); sky.addColorStop(0,"#b8e7fa"); sky.addColorStop(1,"#e1f5d9"); ctx.fillStyle=sky; ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#36734b"; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(width*.28,0); ctx.lineTo(width*.35,height*.48); ctx.lineTo(width*.2,height*.72); ctx.lineTo(0,height*.65); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#24583d"; ctx.beginPath(); ctx.moveTo(width,0); ctx.lineTo(width*.72,0); ctx.lineTo(width*.65,height*.43); ctx.lineTo(width*.82,height*.72); ctx.lineTo(width,height*.65); ctx.closePath(); ctx.fill();
  // Waterfall cliff
  ctx.fillStyle="#8b9e9a"; ctx.beginPath(); ctx.moveTo(width*.32,height*.12); ctx.lineTo(width*.68,height*.12); ctx.lineTo(width*.64,height*.61); ctx.lineTo(width*.36,height*.61); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#d8e4dc"; ctx.beginPath(); ctx.moveTo(width*.42,height*.15); ctx.lineTo(width*.58,height*.15); ctx.lineTo(width*.61,height*.61); ctx.lineTo(width*.39,height*.61); ctx.closePath(); ctx.fill();
  // Animated streams flow down the falls
  for(let i=0;i<9;i++){ const x=width*(.405+i*.024); const sway=Math.sin(elapsed*2.8+i)*4; ctx.strokeStyle=i%2?"#7ed9ef":"#f2ffff"; ctx.lineWidth=3+(i%3); ctx.beginPath(); ctx.moveTo(x,height*.17); ctx.bezierCurveTo(x+sway,height*.3,x-sway,height*.46,x+Math.sin(elapsed*3.5+i)*5,height*.61); ctx.stroke(); }
  // Pool and moving ripples
  ctx.fillStyle="#4caec7"; ctx.beginPath(); ctx.ellipse(width*.5,height*.72,width*.34,height*.16,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle="#9de9f4"; for(let i=0;i<6;i++){ctx.beginPath();ctx.ellipse(width*(.35+i*.06),height*.71,20+((elapsed*18+i*7)%18),3,0,0,Math.PI*2);ctx.fill();}
  // Forest foliage as leafy clusters framing scene
  for(let side=0;side<2;side++){for(let i=0;i<16;i++){const x=side?width*(.72+i*.02):width*(.04+i*.018);const y=height*(.12+(i%6)*.11);ctx.fillStyle=["#1f663d","#34854b","#56a45b"][i%3];ctx.beginPath();ctx.arc(x,y,15+(i%4)*5,0,Math.PI*2);ctx.fill();}}
  // Foreground grass, rocks and soft spray
  ctx.fillStyle="#286442";ctx.fillRect(0,height*.83,width,height*.17);
  ctx.fillStyle="#8fa4a0";ctx.beginPath();ctx.ellipse(width*.25,height*.82,35,18,0,0,Math.PI*2);ctx.ellipse(width*.74,height*.83,42,20,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#ffffff55";for(let i=0;i<22;i++){const x=(i*37+elapsed*22)%width,y=height*(.62+((i*13)%22)/100);ctx.beginPath();ctx.arc(x,y,1.5+(i%3),0,Math.PI*2);ctx.fill();}
  ctx.fillStyle="#163e30";ctx.font="bold 25px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText("FOREST WATERFALL",width/2,height*.08);
}

function drawDogManScene(ctx, width, height, elapsed = 0, action = "walking") {
  // Simple readable two-subject walk cycle; limbs alternate continuously.
  const sky=ctx.createLinearGradient(0,0,0,height);sky.addColorStop(0,"#a8d8f2");sky.addColorStop(1,"#e7f3ce");ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#5d9d55";ctx.fillRect(0,height*.68,width,height*.32);
  ctx.fillStyle="#b8a27b";ctx.fillRect(0,height*.78,width,height*.22);
  for(let i=0;i<7;i++){ctx.fillStyle="#3f7d48";ctx.beginPath();ctx.arc(i*110+35,height*.43,35+(i%3)*9,0,Math.PI*2);ctx.fill();}
  const phase=elapsed*(action === "running" ? 13 : 7), manX=width*(.42+.06*Math.sin(elapsed*.35)), ground=height*.76;
  ctx.save();ctx.translate(manX,ground);
  // legs
  ctx.strokeStyle="#24354c";ctx.lineWidth=13;ctx.lineCap="round";
  ctx.beginPath();ctx.moveTo(-8,-48);ctx.lineTo(-12+Math.sin(phase)*17,0);ctx.moveTo(8,-48);ctx.lineTo(12-Math.sin(phase)*17,0);ctx.stroke();
  // body and head
  ctx.fillStyle="#315f9a";ctx.fillRect(-22,-116,44,67);
  ctx.fillStyle="#e9b68e";ctx.beginPath();ctx.arc(0,-135,20,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#e9b68e";ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(-17,-105);ctx.lineTo(-31+Math.sin(phase)*8,-73);ctx.moveTo(17,-105);ctx.lineTo(28,-82);ctx.stroke();
  ctx.restore();
  const dogX=manX-95, dogY=ground-24;
  ctx.save();ctx.translate(dogX,dogY);
  ctx.fillStyle="#bd824b";ctx.beginPath();ctx.ellipse(0,0,34,20,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(29,-12,18,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#7e5033";ctx.beginPath();ctx.ellipse(18,-27,8,14,-.4,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle="#8c603b";ctx.lineWidth=7;ctx.lineCap="round";ctx.beginPath();
  ctx.moveTo(-20,12);ctx.lineTo(-23+Math.sin(phase)*12,31);ctx.moveTo(-3,12);ctx.lineTo(-3-Math.sin(phase)*12,31);
  ctx.moveTo(12,12);ctx.lineTo(15-Math.sin(phase)*12,31);ctx.moveTo(25,10);ctx.lineTo(27+Math.sin(phase)*12,30);ctx.stroke();
  ctx.strokeStyle="#8c603b";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-30,-5);ctx.quadraticCurveTo(-48,-18,-44,-30);ctx.stroke();
  ctx.fillStyle="#222";ctx.beginPath();ctx.arc(35,-15,2.5,0,Math.PI*2);ctx.fill();ctx.restore();
  ctx.fillStyle="#18354b";ctx.font="bold 25px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText(`A MAN AND DOG — ${action.toUpperCase()}`,width/2,height*.1);
}


function drawBoxingScene(ctx, width, height, elapsed = 0) {
  // Stylized two-boxer scene with a ring, animated guard, punches, dodges and footwork.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#11172b"); sky.addColorStop(1, "#39445c");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, width, height);
  // Arena crowd silhouettes and overhead lights
  for (let i = 0; i < 42; i++) {
    const x = (i * 41) % width, y = height * (.25 + (i % 5) * .045);
    ctx.fillStyle = i % 3 ? "#202a40" : "#68728a";
    ctx.beginPath(); ctx.arc(x, y, 7 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  for (const x of [width * .22, width * .78]) {
    ctx.fillStyle = "#fff4c2"; ctx.beginPath(); ctx.arc(x, height * .1, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff4c222"; ctx.beginPath(); ctx.arc(x, height * .1, 42, 0, Math.PI * 2); ctx.fill();
  }
  // Ring canvas and ropes
  ctx.fillStyle = "#315c88"; ctx.fillRect(width * .08, height * .48, width * .84, height * .4);
  ctx.strokeStyle = "#f4f4f7"; ctx.lineWidth = 5;
  for (const y of [.53, .65, .77]) { ctx.beginPath(); ctx.moveTo(width * .06, height * y); ctx.lineTo(width * .94, height * y); ctx.stroke(); }
  ctx.fillStyle = "#d4dbe7"; ctx.fillRect(width * .08, height * .48, width * .84, 8);
  const beat = Math.sin(elapsed * 5), jab = Math.max(0, Math.sin(elapsed * 3.2));
  function boxer(x, ground, facing, color, glove, phase) {
    ctx.save(); ctx.translate(x + Math.sin(elapsed * 2 + phase) * 5, ground + Math.abs(beat) * 3); ctx.scale(facing, 1);
    // legs, footwork
    ctx.strokeStyle = "#202638"; ctx.lineWidth = 15; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-9, -42); ctx.lineTo(-17 + Math.sin(elapsed * 7 + phase) * 12, 0);
    ctx.moveTo(10, -42); ctx.lineTo(20 - Math.sin(elapsed * 7 + phase) * 12, 0); ctx.stroke();
    // shorts and torso
    ctx.fillStyle = color; ctx.fillRect(-24, -65, 48, 28);
    ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(-22, -119, 44, 57, 12); ctx.fill();
    // head and hair
    ctx.fillStyle = "#b98260"; ctx.beginPath(); ctx.arc(0, -139, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#302a27"; ctx.beginPath(); ctx.arc(0, -148, 18, Math.PI, Math.PI * 2); ctx.fill();
    // guard arms with animated forward punch
    const reach = jab * 27;
    ctx.strokeStyle = "#b98260"; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(-16, -108); ctx.lineTo(-31, -83); ctx.moveTo(16, -108); ctx.lineTo(29 + reach, -94 - jab * 8); ctx.stroke();
    ctx.fillStyle = glove; ctx.beginPath(); ctx.arc(-32, -83, 13, 0, Math.PI * 2); ctx.arc(31 + reach, -94 - jab * 8, 14, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  boxer(width * .34, height * .83, 1, "#d64c56", "#f0c0c6", 0);
  boxer(width * .66, height * .83, -1, "#316fc1", "#c3d9ff", 2);
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.font = "bold 25px system-ui,sans-serif";
  ctx.fillText("BOXING MATCH", width / 2, height * .18);
  ctx.font = "15px system-ui,sans-serif"; ctx.fillStyle = "#e4e9f5";
  ctx.fillText("Two fighters • guard • punch • dodge", width / 2, height * .23);
}

function drawReadingScene(ctx, width, height, elapsed = 0) {
  // Dedicated book-reading scene: seated child, open book, desk and warm room light.
  const bg=ctx.createLinearGradient(0,0,0,height); bg.addColorStop(0,"#f2d9ae"); bg.addColorStop(1,"#8b9b9d"); ctx.fillStyle=bg; ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#f9e7c5";ctx.fillRect(width*.67,height*.12,width*.2,height*.34);
  ctx.fillStyle="#d5a56e";ctx.fillRect(width*.1,height*.62,width*.8,height*.08);
  ctx.fillStyle="#6c4938";ctx.fillRect(width*.27,height*.7,width*.06,height*.2);ctx.fillRect(width*.67,height*.7,width*.06,height*.2);
  // seated reader body and head
  ctx.fillStyle="#315f9a";ctx.beginPath();ctx.roundRect(width*.39,height*.39,width*.22,height*.26,18);ctx.fill();
  ctx.fillStyle="#d9a27e";ctx.beginPath();ctx.arc(width*.5,height*.32,28,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#49352a";ctx.beginPath();ctx.arc(width*.5,height*.29,28,Math.PI,Math.PI*2);ctx.fill();
  // arms reach toward open book
  ctx.strokeStyle="#d9a27e";ctx.lineWidth=14;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(width*.41,height*.47);ctx.lineTo(width*.45,height*.58);ctx.moveTo(width*.59,height*.47);ctx.lineTo(width*.55,height*.58);ctx.stroke();
  ctx.fillStyle="#f5f0df";ctx.beginPath();ctx.moveTo(width*.43,height*.57);ctx.lineTo(width*.5,height*.54);ctx.lineTo(width*.57,height*.57);ctx.lineTo(width*.57,height*.65);ctx.lineTo(width*.5,height*.62);ctx.lineTo(width*.43,height*.65);ctx.closePath();ctx.fill();
  ctx.strokeStyle="#b7a98b";ctx.lineWidth=1;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(width*.445,height*(.585+i*.014));ctx.lineTo(width*.49,height*(.585+i*.014));ctx.moveTo(width*.51,height*(.585+i*.014));ctx.lineTo(width*.555,height*(.585+i*.014));ctx.stroke();}
  ctx.fillStyle="#493c31";ctx.font="bold 24px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText("A BOY READING A BOOK",width/2,height*.1);
  ctx.fillStyle="#f7e8c8";ctx.font="15px system-ui,sans-serif";ctx.fillText("Quiet study time",width/2,height*.15);
}


function drawForestScene(ctx, width, height, t, style, elapsed = 0) {
  const sky = ctx.createLinearGradient(0,0,0,height); sky.addColorStop(0,"#9bd6ed"); sky.addColorStop(1,"#d4e8b0"); ctx.fillStyle=sky; ctx.fillRect(0,0,width,height);
  // Three depth layers of woodland with parallax drift and sunbeams.
  for (let layer=0; layer<3; layer++) {
    const base=height*(.42+layer*.13), scale=1+layer*.35, drift=elapsed*(layer+1)*4;
    for (let i=0;i<13;i++) {
      const x=((i*width/11+drift)% (width+100))-50, y=base+(i%3)*height*.035;
      ctx.fillStyle=["#39794d","#28613f","#174b35"][layer];
      ctx.fillRect(x-8*scale,y,16*scale,height*(.58-layer*.1));
      for(let k=0;k<5;k++){ctx.beginPath();ctx.ellipse(x+(k%2?1:-1)*18*scale,y-12*scale-k*15*scale,27*scale,22*scale,0,0,Math.PI*2);ctx.fill();}
    }
  }
  ctx.fillStyle="#6b9e53";ctx.fillRect(0,height*.78,width,height*.22);
  for(let i=0;i<20;i++){const x=(i*67+elapsed*9)%width,y=height*(.3+(i%7)*.07);ctx.fillStyle=i%2?"#d9ef9a88":"#fff3b988";ctx.beginPath();ctx.ellipse(x,y,3,9,elapsed*.2+i,0,Math.PI*2);ctx.fill();}
  ctx.fillStyle="#f1ffe1";ctx.font="bold 24px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText("DEEP GREEN FOREST",width/2,height*.09);
}
function drawDragonScene(ctx,width,height,elapsed=0) {
  const sky=ctx.createLinearGradient(0,0,0,height);sky.addColorStop(0,"#24113c");sky.addColorStop(1,"#8d4269");ctx.fillStyle=sky;ctx.fillRect(0,0,width,height);
  ctx.fillStyle="#352345";ctx.beginPath();ctx.moveTo(0,height*.8);ctx.lineTo(width*.22,height*.42);ctx.lineTo(width*.42,height*.76);ctx.lineTo(width*.65,height*.32);ctx.lineTo(width,height*.78);ctx.lineTo(width,height);ctx.lineTo(0,height);ctx.fill();
  const bob=Math.sin(elapsed*1.6)*height*.025,x=width*.52,y=height*.47+bob;
  ctx.save();ctx.translate(x,y);ctx.fillStyle="#2b152e";ctx.beginPath();ctx.ellipse(0,0,width*.16,height*.1,-.12,0,Math.PI*2);ctx.fill();
  // Broad wings pulse slowly; tail and neck create a readable dragon silhouette.
  const flap=Math.sin(elapsed*2.3)*.16;
  ctx.beginPath();ctx.moveTo(-width*.04,-height*.03);ctx.quadraticCurveTo(-width*.2,-height*(.28+flap),-width*.25,-height*.12);ctx.lineTo(-width*.12,height*.04);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(width*.04,-height*.03);ctx.quadraticCurveTo(width*.2,-height*(.28-flap),width*.25,-height*.12);ctx.lineTo(width*.12,height*.04);ctx.closePath();ctx.fill();
  ctx.strokeStyle="#2b152e";ctx.lineWidth=width*.025;ctx.beginPath();ctx.moveTo(-width*.1,height*.03);ctx.quadraticCurveTo(-width*.24,height*.14,-width*.3,height*.08);ctx.moveTo(width*.1,-height*.02);ctx.lineTo(width*.18,-height*.12);ctx.stroke();
  ctx.fillStyle="#ffbf62";ctx.beginPath();ctx.arc(width*.17,-height*.09,4,0,Math.PI*2);ctx.fill();ctx.restore();
  ctx.fillStyle="#ffe2f3";ctx.font="bold 25px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText("FANTASY DRAGON",width/2,height*.1);
}

function drawPromptScene(ctx, width, height, t, plan, prompt, style, elapsed = 0) {
  const p = plan.scene;
  if (p === "boxing") { drawBoxingScene(ctx,width,height,elapsed); return; }
  if (p === "waterfall") { drawWaterfallScene(ctx,width,height,t,style,elapsed); return; }
  if (p === "catmouse") { drawCatMouseScene(ctx,width,height,t,style,elapsed); return; }
  if (p === "dogman") { drawDogManScene(ctx,width,height,elapsed,plan.action); return; }
  if (p === "reading") { drawReadingScene(ctx,width,height,elapsed); return; }
  if (p === "forest") { drawForestScene(ctx,width,height,t,style,elapsed); return; }
  if (p === "dragon") { drawDragonScene(ctx,width,height,elapsed); return; }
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
    const x=width*(.15+.65*((elapsed%4.5)/4.5));ctx.fillStyle=accent;ctx.beginPath();ctx.moveTo(x-55,height*.65);ctx.lineTo(x-35,height*.53);ctx.lineTo(x+30,height*.53);ctx.lineTo(x+55,height*.65);ctx.closePath();ctx.fill();ctx.fillRect(x-60,height*.65,120,24);ctx.fillStyle="#111827";ctx.beginPath();ctx.arc(x-35,height*.71,13,0,Math.PI*2);ctx.arc(x+38,height*.71,13,0,Math.PI*2);ctx.fill();
  } else if(p==="garden"){
    ctx.fillStyle="#3d8c4c";ctx.fillRect(0,height*.68,width,height*.32);for(let i=0;i<14;i++){const x=i*width/14,y=height*(.28+(i%4)*.08);ctx.strokeStyle="#2e7443";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x,height*.7);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=["#f8a5c2","#ffd86d","#a6c7ff"][i%3];for(let k=0;k<5;k++){ctx.beginPath();ctx.arc(x+Math.cos(k*1.25)*12,y+Math.sin(k*1.25)*12,8,0,Math.PI*2);ctx.fill();}}
  } else if(p==="sky"){
    ctx.fillStyle=accent;ctx.beginPath();ctx.arc(width*(.72+.03*Math.sin(t*3)),height*.35,height*.13,0,Math.PI*2);ctx.fill();for(let i=0;i<5;i++){ctx.fillStyle="#ffffff88";ctx.beginPath();ctx.ellipse(width*(.12+i*.2),height*(.3+(i%2)*.13),42,15,0,0,Math.PI*2);ctx.fill();}
  } else if(p==="mountain"){
    ctx.fillStyle="#263e57";ctx.beginPath();ctx.moveTo(0,height*.75);ctx.lineTo(width*.25,height*.25);ctx.lineTo(width*.48,height*.72);ctx.lineTo(width*.7,height*.2);ctx.lineTo(width,height*.75);ctx.lineTo(width,height);ctx.lineTo(0,height);ctx.fill();ctx.fillStyle="#e8f5ff";ctx.beginPath();ctx.moveTo(width*.25,height*.25);ctx.lineTo(width*.18,height*.4);ctx.lineTo(width*.28,height*.37);ctx.lineTo(width*.35,height*.48);ctx.closePath();ctx.fill();
  } else {
    const x=width*(.5+.15*Math.sin(t*6)),y=height*(.48+.1*Math.cos(t*5));ctx.fillStyle=accent;ctx.beginPath();ctx.arc(x,y,height*.16,0,Math.PI*2);ctx.fill();for(let i=0;i<8;i++){ctx.strokeStyle=accent+"88";ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,height*(.2+i*.04),t+i,t+i+1.2);ctx.stroke();}
  }
  const beat = plan.beats.find(item => t >= item.start && t < item.end) || plan.beats[2];
  ctx.fillStyle="#ffffffdd";ctx.font="bold 22px system-ui,sans-serif";ctx.textAlign="center";ctx.fillText(plan.title.toUpperCase(),width/2,height*.1,width*.9);
  ctx.fillStyle="#ffffffbb";ctx.font="14px system-ui,sans-serif";ctx.fillText(beat.shot.toUpperCase()+" · "+plan.action.toUpperCase(),width/2,height*.94);
}

function drawFrame(ctx, width, height, prompt, style, seconds, t, elapsed = 0, referenceImage = null, motionStrength = 0.5, plannedStoryboard = null) {
  if (referenceImage) {
    const zoom = 1.02 + 0.12 * t * motionStrength;
    const panX = Math.sin(elapsed * 0.25) * width * 0.025 * motionStrength;
    const panY = Math.cos(elapsed * 0.2) * height * 0.02 * motionStrength;
    const scale = Math.max(width / referenceImage.width, height / referenceImage.height) * zoom;
    const dw = referenceImage.width * scale, dh = referenceImage.height * scale;
    ctx.drawImage(referenceImage, (width - dw) / 2 + panX, (height - dh) / 2 + panY, dw, dh);
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, "#00000025"); shade.addColorStop(1, "#00000066");
    ctx.fillStyle = shade; ctx.fillRect(0, 0, width, height);
    if (prompt.trim()) {
      ctx.fillStyle = "#ffffffee"; ctx.font = "bold 20px system-ui,sans-serif"; ctx.textAlign = "center";
      ctx.fillText(prompt.trim().slice(0, 80), width / 2, height * 0.9, width * 0.88);
    }
    return;
  }
  const promptPlan = plannedStoryboard || planStoryboard(prompt, seconds, style);
  const zoom = 1.06 + Math.sin(t * Math.PI) * .05;
  const drift = Math.sin(elapsed * .25) * width * .02;
  ctx.save(); ctx.translate(width / 2 + drift, height / 2); ctx.scale(zoom, zoom); ctx.translate(-width / 2, -height / 2);
  drawPromptScene(ctx, width, height, t, promptPlan, prompt, style, elapsed); ctx.restore();
}
export async function renderInBrowser({ prompt, duration, style, aspectRatio = "3:2", referenceFile = null, soundtrack = "Off", caption = "", motionStrength = 0.5, onProgress, signal }) {
  const renderSettings = getRenderSettings(duration);
  duration = renderSettings.duration;
  if (!("MediaRecorder" in window) || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error("This browser doesn't support local video recording. Please use an updated Chrome or Edge browser.");
  }

  const canvas = document.createElement("canvas");
  const { width, height } = getCanvasDimensions(aspectRatio);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Could not create the video canvas in this browser.");

  let referenceImage = null;
  if (referenceFile) {
    if (!referenceFile.type.startsWith("image/")) throw new Error("Image-to-video currently requires a PNG, JPG, or WEBP image.");
    try {
      referenceImage = await createImageBitmap(referenceFile);
    } catch {
      throw new Error("Could not read the selected reference image. Try a PNG or JPG.");
    }
  }
  const stream = canvas.captureStream(24);
  let audioContext = null;
  let audioDestination = null;
  const audioNodes = [];
  if (soundtrack === "Ambient" && "AudioContext" in window) {
    try {
      audioContext = new AudioContext();
      audioDestination = audioContext.createMediaStreamDestination();
      const master = audioContext.createGain(); master.gain.value = 0.035; master.connect(audioDestination);
      for (const frequency of [110, 164.81, 220]) {
        const oscillator = audioContext.createOscillator(); const gain = audioContext.createGain();
        oscillator.type = "sine"; oscillator.frequency.value = frequency; gain.gain.value = frequency === 110 ? 0.55 : 0.22;
        oscillator.connect(gain); gain.connect(master); oscillator.start(); audioNodes.push(oscillator, gain);
      }
      audioDestination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
      await audioContext.resume();
    } catch { if (audioContext) await audioContext.close().catch(() => {}); audioContext = null; }
  }
  const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9" : "video/webm";
  let recorder;
  let webm;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: renderSettings.videoBitsPerSecond });
    const chunks = [];
    const finished = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      recorder.onerror = () => reject(new Error("Browser video recording failed. Try a shorter clip or another browser."));
    });

    recorder.start(500);
    const fps = renderSettings.fps;
    const frames = renderSettings.frames;
    const plannedStoryboard = planStoryboard(prompt, duration, style);\n    // Reuse prompt interpretation across every frame to cut repeated CPU work.
    for (let frame = 0; frame < frames; frame++) {
      const t = frame / frames;
      const elapsed = frame / fps;
      drawFrame(ctx, canvas.width, canvas.height, prompt, style, duration, t, elapsed, referenceImage, motionStrength, plannedStoryboard);
      if (caption) { ctx.save(); ctx.fillStyle = "#00000088"; ctx.fillRect(canvas.width * .08, canvas.height * .78, canvas.width * .84, canvas.height * .12); ctx.fillStyle = "#ffffff"; ctx.font = "bold 22px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.fillText(caption, canvas.width / 2, canvas.height * .85, canvas.width * .78); ctx.restore(); }
      const plan = plannedStoryboard;
      const beat = plan.beats.find(item => t >= item.start && t < item.end) || plan.beats[2];
      ctx.fillStyle = "#ffffffcc"; ctx.font = "bold 16px system-ui,sans-serif"; ctx.textAlign = "center";
      ctx.fillText(beat.shot.toUpperCase(), canvas.width / 2, canvas.height * .91);
      onProgress?.(Math.round((frame / frames) * 65), referenceImage ? "Animating your uploaded image with camera motion…" : "Rendering animation at 18 FPS for efficient local processing…");
      await new Promise(resolve => setTimeout(resolve, 1000 / fps));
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
    audioNodes.forEach(node => { try { node.stop?.(); node.disconnect?.(); } catch { /* already stopped */ } });
    if (audioContext) { try { await audioContext.close(); } catch { /* audio context already closed */ } }\n    if (referenceImage) { try { referenceImage.close(); } catch { /* image bitmap already released */ } }
  }

  if (signal?.aborted) throw new DOMException("Render cancelled by user.", "AbortError");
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
    if (signal?.aborted) throw new DOMException("Render cancelled by user.", "AbortError");
    await ffmpeg.writeFile("input.webm", new Uint8Array(await webm.arrayBuffer()));
    const exitCode = await ffmpeg.exec(["-i", "input.webm", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", "output.mp4"]);
    if (exitCode !== 0) throw new Error("MP4 conversion failed. Please try a shorter clip.");
    const data = await ffmpeg.readFile("output.mp4");
    onProgress?.(100, "MP4 is ready to download.");
    return new Blob([data], { type: "video/mp4" });
  } catch (error) {
    if (signal?.aborted) throw new DOMException("Render cancelled by user.", "AbortError");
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
