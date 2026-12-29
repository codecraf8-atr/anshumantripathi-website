import { list } from "@vercel/blob";
import { json, requireAdmin, readPrivateJson } from "../_lib/store.js";

const ANALYTICS_PREFIX = "analytics/";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return json(res, 405, { error: "Method not allowed" });
  }
  try {
    const session = await requireAdmin(req);
    if (!session) {
      return json(res, 401, { error: "Unauthorized. Please sign in." });
    }
    const { blobs } = await list({ prefix: ANALYTICS_PREFIX });
    const rows = await Promise.all(
      blobs
        .filter((b) => b.pathname.endsWith(".json"))
        .map(async (b) => {
          try {
            return await readPrivateJson(b.pathname);
          } catch {
            return null;
          }
        })
    );
    const clean = rows.filter(Boolean);
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      days.push(d);
    }
    let totalViews = 0;
    let views7d = 0;
    const bySlug = {};
    for (const r of clean) {
      const tv = r.totalViews || 0;
      totalViews += tv;
      let s7 = 0;
      for (const day of days) s7 += r.daily?.[day] || 0;
      views7d += s7;
      bySlug[r.slug] = { totalViews: tv, views7d: s7, lastViewedAt: r.lastViewedAt || null };
    }
    return json(res, 200, { totalViews, views7d, bySlug });
  } catch (err) {
    console.error("GET /api/admin/analytics failed:", err);
    return json(res, 500, { error: "Unable to load analytics." });
  }
}
