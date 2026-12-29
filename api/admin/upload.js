import crypto from "node:crypto";
import { put } from "@vercel/blob";
import { json, readBody, requireAdmin } from "../_lib/store.js";

const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_BYTES = 4 * 1024 * 1024;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return json(res, 405, { error: "Method not allowed" });
  }
  try {
    const session = await requireAdmin(req);
    if (!session) {
      return json(res, 401, { error: "Unauthorized. Please sign in." });
    }

    const body = await readBody(req);
    const dataUrl = String(body.dataUrl || "");
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return json(res, 400, { error: "Invalid image payload." });
    }

    const mime = match[1].toLowerCase();
    const ext = ALLOWED_TYPES[mime];
    if (!ext) {
      return json(res, 400, { error: "Unsupported image type. Use JPG, PNG, WebP, or GIF." });
    }

    const buf = Buffer.from(match[2], "base64");
    if (!buf.length || buf.length > MAX_BYTES) {
      return json(res, 400, { error: "Image must be under 4 MB." });
    }

    const key = `media/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    await put(key, buf, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: mime,
      cacheControlMaxAge: 31536000,
    });

    return json(res, 201, {
      key,
      url: `/api/media?key=${encodeURIComponent(key)}`,
      size: buf.length,
      contentType: mime,
    });
  } catch (err) {
    console.error("POST /api/admin/upload failed:", err);
    return json(res, 500, { error: "Failed to upload image." });
  }
}
