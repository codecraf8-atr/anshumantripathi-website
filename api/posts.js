import { json, listAllPosts, isPubliclyVisible, effectiveDate } from "./_lib/store.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return json(res, 405, { error: "Method not allowed" });
  }
  try {
    const now = Date.now();
    const all = await listAllPosts();
    const visible = all
      .filter((p) => isPubliclyVisible(p, now))
      .map((p) => ({
        slug: p.slug,
        title: p.title,
        excerpt: p.excerpt || "",
        category: p.category || "Essay",
        coverImage: p.coverImage || "",
        readingTime: p.readingTime || 1,
        publishedAt: effectiveDate(p),
      }))
      .sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0));

    return json(res, 200, { posts: visible }, {
      "Cache-Control": "s-maxage=30, stale-while-revalidate=60",
    });
  } catch (err) {
    console.error("GET /api/posts failed:", err);
    return json(res, 500, { error: "Unable to load posts right now." });
  }
}
