import { listAllPosts, isPubliclyVisible, effectiveDate } from "./_lib/store.js";

function escXml(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export default async function handler(req, res) {
  try {
    const base = "https://anshumantripathi.co.in";
    const now = Date.now();
    const posts = (await listAllPosts()).filter((p) => isPubliclyVisible(p, now));

    const urls = [
      { loc: `${base}/`, lastmod: new Date().toISOString().slice(0, 10) },
      { loc: `${base}/about.html`, lastmod: new Date().toISOString().slice(0, 10) },
      { loc: `${base}/writing/`, lastmod: new Date().toISOString().slice(0, 10) },
      { loc: `${base}/projects/`, lastmod: new Date().toISOString().slice(0, 10) },
      ...posts.map((p) => ({
        loc: `${base}/writing/post.html?slug=${encodeURIComponent(p.slug)}`,
        lastmod: String(effectiveDate(p) || "").slice(0, 10) || new Date().toISOString().slice(0, 10),
      })),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${escXml(u.loc)}</loc><lastmod>${escXml(u.lastmod)}</lastmod></url>`)
      .join("\n")}\n</urlset>`;

    res.statusCode = 200;
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    res.end(xml);
  } catch (err) {
    console.error("GET /api/sitemap failed:", err);
    res.statusCode = 500;
    res.end("Sitemap error");
  }
}
