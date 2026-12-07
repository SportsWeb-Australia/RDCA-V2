/* POST /api/chat { question } -> answer; GET /api/chat -> what the chat can answer from.
   Vercel wrapper around chat/handler.js (the same handler the Cloudflare Pages Function uses). */
const kb = require("../chat/knowledge.json");
const snapshot = require("../data/playhq.json");

module.exports = async function handler(req, res) {
  const { handle } = await import("../chat/handler.js");
  let raw = "";
  if (req.method === "POST") {
    raw = typeof req.body === "string" ? req.body : req.body ? JSON.stringify(req.body) : await new Promise((ok) => {
      let s = ""; req.on("data", (c) => { s += c; if (s.length > 4096) req.destroy(); }); req.on("end", () => ok(s));
    });
  }
  const proto = req.headers["x-forwarded-proto"] || "https";
  const r = handle({
    method: req.method, origin: req.headers.origin, selfOrigin: `${proto}://${req.headers.host}`,
    contentLength: Number(req.headers["content-length"] || 0), raw,
    ip: req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "unknown", kb, snapshot,
  });
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(r.status).json(r.body);
};
