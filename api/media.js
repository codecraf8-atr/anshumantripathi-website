import { get } from "@vercel/blob";

const SAFE_KEY_RE = /^media\/[0-9]+-[a-f0-9]+\.(jpg|png|webp|gif)$/;
const CONTENT_TYPES = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.statusCode = 405;
    return res.end("Method not allowed");
  }
  const key = String(req.query?.key || "").trim();
  const match = key.match(SAFE_KEY_RE);
  if (!match) {
    res.statusCode = 400;
    return res.end("Invalid media key");
  }
  try {
    const result = await get(key, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) {
      res.statusCode = 404;
      return res.end("Not found");
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", CONTENT_TYPES[match[1]] || "application/octet-stream");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const ab = await new Response(result.stream).arrayBuffer();
    res.end(Buffer.from(ab));
  } catch (err) {
    console.error("GET /api/media failed:", err);
    res.statusCode = 404;
    res.end("Not found");
  }
}
