import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export const config = { api: { bodyParser: false } };

const allowed = [
  /^health$/,
  /^jobs$/,
  /^jobs\/[a-f0-9]{32}$/,
  /^videos\/[a-f0-9]{32}\.mp4$/,
];

export default async function handler(req, res) {
  const method = req.method || "GET";
  if (!["GET", "POST", "HEAD"].includes(method)) {
    res.setHeader("Allow", "GET, POST, HEAD");
    return res.status(405).json({ detail: "Method not allowed." });
  }

  const engineUrl = process.env.VIDGEN_ENGINE_URL?.replace(/\/$/, "");
  const engineToken = process.env.VIDGEN_ENGINE_TOKEN;
  if (!engineUrl || !engineToken) {
    return res.status(503).json({
      detail: "VIDgen GPU engine is not connected yet. Configure VIDGEN_ENGINE_URL and VIDGEN_ENGINE_TOKEN in Vercel.",
    });
  }

  const incoming = new URL(req.url, `https://${req.headers.host || "vidgen.local"}`);
  const prefix = "/api/engine/";
  if (!incoming.pathname.startsWith(prefix)) {
    return res.status(404).json({ detail: "Unknown engine route." });
  }
  const enginePath = incoming.pathname.slice(prefix.length);
  if (!allowed.some((pattern) => pattern.test(enginePath))) {
    return res.status(404).json({ detail: "Unknown engine route." });
  }
  if (method === "POST" && enginePath !== "jobs") {
    return res.status(405).json({ detail: "POST is only supported for job creation." });
  }

  const headers = new Headers();
  for (const name of ["content-type", "accept"]) {
    const value = req.headers[name];
    if (value) headers.set(name, Array.isArray(value) ? value.join(",") : value);
  }
  headers.set("x-vidgen-token", engineToken);

  try {
    const controller = new AbortController();
    const connectTimer = setTimeout(() => controller.abort(), 15_000);
    let upstream;
    try {
      upstream = await fetch(`${engineUrl}/${enginePath}${incoming.search}`, {
        method,
        headers,
        body: method === "POST" ? req : undefined,
        ...(method === "POST" ? { duplex: "half" } : {}),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(connectTimer);
    }

    res.statusCode = upstream.status;
    for (const name of ["content-type", "content-length", "content-disposition", "cache-control"]) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    if (!upstream.body) return res.end();
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (error) {
    if (!res.headersSent) {
      res.status(502).json({
        detail: error.name === "TimeoutError"
          ? "VIDgen GPU engine did not respond in time."
          : "Could not reach the VIDgen GPU engine. Check that the GPU service is running.",
      });
    } else {
      res.destroy(error);
    }
  }
}
