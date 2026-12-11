export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) return res.status(503).json({ error: "Video provider is not configured." });

  const id = typeof req.query?.id === "string" ? req.query.id : "";
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(id)) return res.status(400).json({ error: "Invalid generation ID." });

  try {
    const upstream = await fetch(`https://api.replicate.com/v1/predictions/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await upstream.json();
    if (!upstream.ok) return res.status(upstream.status).json({ error: data?.detail || "Could not retrieve generation status." });
    const output = Array.isArray(data.output) ? data.output[0] : (typeof data.output === "string" ? data.output : null);
    return res.status(200).json({
      id: data.id,
      status: data.status,
      videoUrl: output,
      error: data.error || null
    });
  } catch {
    return res.status(502).json({ error: "Could not reach the video provider." });
  }
}
