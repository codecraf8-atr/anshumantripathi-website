import { json, readBody, readPost, isPubliclyVisible, isValidSlug, readPrivateJson, writePrivateJson } from "./_lib/store.js";

const ANALYTICS_PREFIX = "analytics/";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return json(res, 405, { error: "Method not allowed" });
  }
  try {
    const body = await readBody(req);
    const slug = String(body.slug || "").trim().toLowerCase();
    if (!isValidSlug(slug)) {
      return json(res, 400, { error: "Invalid slug." });
    }
    const post = await readPost(slug);
    if (!post || !isPubliclyVisible(post)) {
      return json(res, 404, { error: "Post not found." });
    }

    const ua = String(req.headers?.["user-agent"] || "").toLowerCase();
    if (/bot|crawler|spider|preview|facebookexternalhit|linkedinbot|whatsapp/i.test(ua)) {
      return json(res, 200, { ok: true, ignored: true });
    }

    const key = `${ANALYTICS_PREFIX}${slug}.json`;
    const today = new Date().toISOString().slice(0, 10);
    const existing = (await readPrivateJson(key)) || { slug, totalViews: 0, daily: {} };
    existing.totalViews = (existing.totalViews || 0) + 1;
    existing.daily = existing.daily || {};
    existing.daily[today] = (existing.daily[today] || 0) + 1;
    existing.lastViewedAt = new Date().toISOString();

    await writePrivateJson(key, existing);
    return json(res, 200, { ok: true, totalViews: existing.totalViews });
  } catch (err) {
    console.error("POST /api/track failed:", err);
    return json(res, 200, { ok: false });
  }
}
