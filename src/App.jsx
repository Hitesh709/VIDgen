import { useMemo, useRef, useState } from "react";
import { renderInBrowser } from "./browserRenderer.js";
import { planStoryboard } from "./promptPlanner.js";
import {
  Aperture, ArrowDownToLine, AudioLines, Check, ChevronDown, Clapperboard,
  Clock3, Film, ImagePlus, LayoutDashboard, LoaderCircle, Menu, Mic2,
  Play, Plus, Settings2, Sparkles, Subtitles, Upload, WandSparkles, X
} from "lucide-react";

const examples = [
  { title: "Across the misty mountains", type: "Cinematic travel", time: "00:18", tone: "mountain" },
  { title: "A world made of light", type: "Dream sequence", time: "00:12", tone: "light" },
  { title: "The last frontier", type: "Sci-fi trailer", time: "00:24", tone: "space" },
];

function App() {
  const [prompt, setPrompt] = useState("");
  const [duration, setDuration] = useState("6 seconds");
  const [ratio, setRatio] = useState("3:2");
  const [style, setStyle] = useState("Cinematic");
  const [soundtrack, setSoundtrack] = useState("Ambient");
  const [caption, setCaption] = useState("");
  const [motion, setMotion] = useState(50);
  const [mode, setMode] = useState("Text to video");
  const [status, setStatus] = useState("idle");
  const [progress, setProgress] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");
  const [outputType, setOutputType] = useState("mp4");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [storyboardRefresh, setStoryboardRefresh] = useState(0);
  const fileRef = useRef(null);
  const renderAbortRef = useRef(null);

  const promptCount = useMemo(() => prompt.trim().length, [prompt]);
  const storyboard = useMemo(() => prompt.trim() ? planStoryboard(prompt, Number.parseInt(duration, 10), style) : null, [prompt, duration, style, storyboardRefresh]);

  async function generate() {
    if (isGenerating) { renderAbortRef.current?.abort(); setMessage('Cancelling render…'); return; }
    if (!prompt.trim()) {
      setMessage("Describe the video you want to create first.");
      return;
    }
    if (mode === "Image to video" && !file) {
      setMessage("Upload a reference image first, then describe the motion you want.");
      return;
    }
    const renderController = new AbortController();
    renderAbortRef.current = renderController;
    setIsGenerating(true);
    setVideoUrl("");
    setProgress(0);
    setStatus("generating");
    setMessage("Preparing your local VIDgen render…");
    try {
      const blob = await renderInBrowser({
        prompt: prompt.trim(),
        duration: Number.parseInt(duration, 10),
        style,
        aspectRatio: ratio,
        soundtrack,
        caption: caption.trim(),
        motionStrength: motion / 100,
        referenceFile: mode === "Image to video" ? file : null,
        signal: renderController.signal,
        onProgress: (value, text) => { setProgress(value); setMessage(text); },
      });
      const url = URL.createObjectURL(blob);
      setOutputType(blob.type === "video/mp4" ? "mp4" : "webm");
      setVideoUrl(url);
      setStatus("done");
      setMessage(mode === "Image to video" ? "Your image animation is ready. VIDgen preserved your uploaded image and added cinematic pan and zoom motion." : blob.type === "video/mp4" ? "Your MP4 is ready. It was rendered locally in this browser; no external render server was used." : "MP4 conversion failed on this browser, but your video was saved as WebM instead. You can still play or download it.");
    } catch (error) {
      if (error.name === "AbortError") { setStatus("idle"); setMessage("Render cancelled. You can adjust the prompt and start again."); }
      else { setStatus("error"); setMessage(error.message || "VIDgen browser render failed."); }
    } finally {
      renderAbortRef.current = null;
      setIsGenerating(false);
    }
  }

  function chooseFile(event) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!selected.type.startsWith("image/")) {
      setMessage("Please choose a still image (PNG, JPG, or WEBP) for image-to-video.");
      return;
    }
    if (selected.size > 20 * 1024 * 1024) {
      setMessage("Reference images must be 20 MB or smaller to protect browser memory.");
      event.target.value = "";
      return;
    }
    setFile(selected);
    setStatus("idle");
    setMessage(selected.name + " added as a visual reference.");
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <a className="brand" href="#"><span className="brand-mark"><Aperture size={20}/></span><span>VID<span className="brand-accent">gen</span></span><span className="brand-beta">STUDIO</span></a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list">
          <a className="nav-item active" href="#"><LayoutDashboard size={17}/> Studio <span className="nav-dot"/></a>
          <a className="nav-item" href="#projects"><Film size={17}/> My projects</a>
          <a className="nav-item" href="#assets"><ImagePlus size={17}/> Assets</a>
        </nav>
        <div className="sidebar-spacer"/>
        <div className="upgrade-card"><div className="upgrade-icon"><Sparkles size={17}/></div><strong>Make every idea cinematic.</strong><p>Build your next story with VIDgen.</p><button onClick={() => setMessage("Plans and billing will be available in a future release.")}>Explore studio <span>↗</span></button></div>
        <button className="profile-row"><div className="avatar">V</div><span><strong>VIDgen Creator</strong><small>Free workspace</small></span><Settings2 size={17}/></button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Open menu"><Menu size={20}/></button>
          <div className="breadcrumb">Workspace <span>/</span> <strong>Studio</strong></div>
          <div className="top-actions"><span className="status-pill"><i/> Studio online</span><button className="help-button" onClick={() => setMessage("VIDgen Studio renders prompt-led motion graphics in your browser and exports MP4.")}>Help</button><div className="avatar small">V</div></div>
        </header>

        <div className="content-wrap">
          <section className="welcome-row">
            <div><div className="eyebrow"><Sparkles size={13}/> YOUR CREATIVE WORKSPACE</div><h1>Ideas into <span>motion.</span></h1><p>Give your imagination a direction. We'll help shape the story.</p></div>
            <div className="welcome-art"><div className="orb orb-one"/><div className="orb orb-two"/><div className="art-ring"><Aperture size={47}/></div><span className="art-caption">CREATE · EXPLORE · REPEAT</span></div>
          </section>

          <section className="studio-grid">
            <div className="create-panel panel">
              <div className="panel-heading"><div><span className="step-label">01 — CREATE</span><h2>Start with an idea</h2></div><span className="sparkle-badge"><WandSparkles size={16}/> AI STUDIO</span></div>
              <div className="mode-tabs">
                {["Text to video", "Image to video"].map((item) => <button key={item} className={mode === item ? "selected" : ""} onClick={() => setMode(item)}>{item === "Text to video" ? <Subtitles size={15}/> : <ImagePlus size={15}/>} {item}</button>)}
              </div>
              <label className="field-label" htmlFor="prompt">YOUR VIDEO CONCEPT <span>Be descriptive — set the scene.</span></label>
              <div className="prompt-wrap"><textarea id="prompt" value={prompt} onChange={(e) => { setPrompt(e.target.value); setStatus("idle"); }} placeholder="A cinematic aerial shot sweeping over the lush green valleys of Northeast India at sunrise, soft clouds drifting between mountain peaks, warm golden light, gentle camera movement..." maxLength={1200}/><div className="prompt-footer"><span><Sparkles size={13}/> Be imaginative. Every detail matters.</span><span>{promptCount}/1200</span></div></div>

              {storyboard && mode === "Text to video" && <div className="storyboard-preview" aria-live="polite"><div className="storyboard-head"><Sparkles size={15}/><strong>Prompt storyboard</strong><button className="storyboard-refresh" type="button" onClick={() => setStoryboardRefresh(value => value + 1)} aria-label="Refresh prompt storyboard" title="Refresh storyboard"><span>↻</span> Refresh</button><span>{storyboard.confidence === "low" ? "General scene" : "Prompt matched"}</span></div><div className="storyboard-meta"><b>Scene:</b> {storyboard.scene} <b>Action:</b> {storyboard.action} <b>Camera:</b> {storyboard.camera}</div><p>{storyboard.environment}</p><div className="storyboard-meta"><b>Lighting:</b> {storyboard.visualCues.lighting} <b>Depth:</b> {storyboard.visualCues.depth}</div><div className="storyboard-cues"><span>{storyboard.visualCues.timeOfDay}</span><span>{storyboard.visualCues.colors}</span><span>{storyboard.visualCues.detail}</span></div><div className="storyboard-assets"><b>Visual layers:</b> {storyboard.sceneAssets.map((asset) => <span key={asset}>{asset.replaceAll("-", " ")}</span>)}</div><ol>{storyboard.beats.map((beat) => <li key={beat.shot}><strong>{beat.shot}</strong> — {beat.direction}</li>)}</ol><small>Local prompt planner · procedural scene layers · review the visual plan before generating</small></div>}

              {mode === "Image to video" && <div className="upload-zone" onClick={() => fileRef.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && fileRef.current?.click()}><Upload size={19}/><span>{file ? file.name : "Upload a reference image"}</span><small>PNG, JPG, WEBP</small><input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={chooseFile}/></div>}

              <div className="field-label settings-title">DIRECT THE DETAILS</div>
              <div className="settings-grid">
                <label><span><Clock3 size={14}/> DURATION</span><div className="select-wrap"><select value={duration} onChange={(e) => setDuration(e.target.value)}><option>6 seconds</option><option>15 seconds</option><option>30 seconds</option><option>60 seconds</option></select><ChevronDown size={14}/></div></label>
                <label><span><Clapperboard size={14}/> VISUAL STYLE</span><div className="select-wrap"><select value={style} onChange={(e) => setStyle(e.target.value)}><option>Cinematic</option><option>Photorealistic</option><option>Anime</option><option>3D animation</option><option>Documentary</option><option>Vintage film</option></select><ChevronDown size={14}/></div></label>
                <label className="ratio-field"><span><Film size={14}/> ASPECT RATIO</span><div className="select-wrap"><select value={ratio} onChange={(e) => setRatio(e.target.value)} aria-label="Video aspect ratio"><option>16:9</option><option>9:16</option><option>1:1</option><option>3:2</option></select><ChevronDown size={14}/></div></label>
                <label><span><AudioLines size={14}/> SOUNDTRACK</span><div className="select-wrap"><select value={soundtrack} onChange={(e) => setSoundtrack(e.target.value)}><option>Ambient</option><option>Off</option></select><ChevronDown size={14}/></div></label>
              </div>
              <label className="field-label settings-title" htmlFor="caption">EDITING — OPTIONAL CAPTION <span>Overlay a short title on your clip.</span></label>
              <input id="caption" className="caption-input" value={caption} onChange={(e) => setCaption(e.target.value.slice(0, 80))} maxLength={80} placeholder="Add a title or caption (up to 80 characters)" />
              <label className="motion-control"><span>CAMERA MOTION <strong>{motion}%</strong></span><input type="range" min="0" max="100" step="10" value={motion} onChange={(e) => setMotion(Number(e.target.value))} /><small>Lower = subtle movement · Higher = stronger cinematic push</small></label>
              <button className="generate-button" onClick={generate}><Sparkles size={17}/> {isGenerating ? `Cancel render · ${progress}%` : "Generate video"} <span>{isGenerating ? <X size={16}/> : "↗"}</span></button>
              <div className="fine-print">Local browser render · optional synthesized ambient audio · caption & camera controls · MP4/WebM fallback. Procedural motion graphics, not diffusion footage.</div>
              {message && <div className={`notice ${status === "demo" ? "notice-info" : ""}`}><span>{status === "demo" ? <Check size={15}/> : <AudioLines size={15}/>}</span><p>{message}</p><button onClick={() => setMessage("")} aria-label="Dismiss"><X size={14}/></button></div>}
            </div>

            <div className="preview-column">
              <div className="preview-panel panel">
                <div className="preview-top"><div><span className="step-label">02 — PREVIEW</span><h2>Your canvas</h2></div><span className="live-label"><i/> LIVE PREVIEW</span></div>
                <div className="preview-screen">
                  {videoUrl ? <video className="generated-video" src={videoUrl} controls playsInline /> : <>
                    <div className="screen-stars"/><div className="screen-mountain back"/><div className="screen-mountain front"/><div className="screen-glow"/>
                    <div className="preview-center"><div className="play-circle"><Play size={19} fill="currentColor"/></div><strong>Your story starts here</strong><span>Write a prompt to begin creating</span></div>
                    <div className="screen-bottom"><span><span className="red-dot"/> {isGenerating ? "RENDERING VIDEO" : "READY TO CREATE"}</span><span>00:00 / {duration.replace(" seconds","s")}</span></div>
                  </>}
                </div>
                {videoUrl && <a className="download-video" href={videoUrl} download={`vidgen-video.${outputType}`} target="_blank" rel="noreferrer"><ArrowDownToLine size={15}/> Open / download generated video</a>}
                <div className="preview-meta"><span><span className="meta-icon"><Film size={14}/></span> {ratio} format</span><span><span className="meta-icon"><WandSparkles size={14}/></span> {style} look</span><span><span className="meta-icon"><Clock3 size={14}/></span> {duration}</span></div>
              </div>
              <div className="tip-card"><div className="tip-icon"><Mic2 size={18}/></div><div><strong>A little creative direction goes a long way.</strong><p>Describe camera movement, lighting, mood and subject to guide your result.</p></div><span className="tip-spark">✳</span></div>
            </div>
          </section>

          <section className="projects-section" id="projects"><div className="section-heading"><div><span className="step-label">YOUR CREATIVE JOURNEY</span><h2>Made for inspiration</h2></div><button onClick={() => setMessage("Your project library is ready for generated videos.")}>View all <span>↗</span></button></div><div className="example-grid">{examples.map((item, index) => <article className="example-card" key={item.title}><div className={`example-art ${item.tone}`}><div className="example-art-shape"/><span className="example-index">0{index + 1}</span><span className="example-time">{item.time}</span><div className="example-play"><Play size={15} fill="currentColor"/></div></div><div className="example-info"><div><strong>{item.title}</strong><span>{item.type}</span></div><button aria-label="Open example" onClick={() => setPrompt(item.title + ", cinematic camera movement, rich atmospheric lighting, high detail.")}>↗</button></div></article>)}</div></section>

          <footer><span>© 2026 VIDgen Studio</span><span>Made for the stories only you can tell <Sparkles size={12}/></span><span>CREATIVE TOOLS, ENDLESS POSSIBILITIES</span></footer>
        </div>
      </main>
      {menuOpen && <button className="mobile-overlay" aria-label="Close menu" onClick={() => setMenuOpen(false)}/>}
    </div>
  );
}

export default App;
