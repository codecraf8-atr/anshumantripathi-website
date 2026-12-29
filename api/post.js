import { json, readPost, isPubliclyVisible, isValidSlug, effectiveDate } from "./_lib/store.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return json(res, 405, { error: "Method not allowed" });
  }
  try {
    const slug = String(req.query?.slug || "").trim().toLowerCase();
    if (!isValidSlug(slug)) {
      return json(res, 400, { error: "Invalid slug." });
    }
    const post = await readPost(slug);
    if (!post || !isPubliclyVisible(post)) {
      return json(res, 404, { error: "Post not found." });
    }
    return json(
      res,
      200,
      {
        post: {
          slug: post.slug,
          title: post.title,
          excerpt: post.excerpt || "",
          category: post.category || "Essay",
          coverImage: post.coverImage || "",
          content: post.content || "",
          readingTime: post.readingTime || 1,
          publishedAt: effectiveDate(post),
        },
      },
      { "Cache-Control": "s-maxage=30, stale-while-revalidate=60" }
    );
  } catch (err) {
    console.error("GET /api/post failed:", err);
    return json(res, 500, { error: "Unable to load post right now." });
  }
}
