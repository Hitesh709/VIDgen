export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return res.status(503).json({
      error: "Video generation is not connected yet. Add REPLICATE_API_TOKEN in Vercel Project Settings → Environment Variables, then redeploy."
    });
  }

  const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
  if (!prompt) return res.status(400).json({ error: "A video prompt is required." });
  if (prompt.length > 1200) return res.status(400).json({ error: "Prompt must be 1,200 characters or fewer." });

  try {
    const upstream = await fetch("https://api.replicate.com/v1/models/minimax/video-01/predictions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Prefer: "wait=1"
      },
      body: JSON.stringify({ input: { prompt, prompt_optimizer: true } })
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data?.detail || data?.error || "The video provider rejected the request." });
    }
    return res.status(202).json({
      id: data.id,
      status: data.status,
      statusUrl: data.urls?.get || null,
      videoUrl: Array.isArray(data.output) ? data.output[0] : (typeof data.output === "string" ? data.output : null)
    });
  } catch (error) {
    return res.status(502).json({ error: "Could not reach the video provider. Please try again." });
  }
}
