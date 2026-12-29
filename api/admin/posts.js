import {
  json,
  readBody,
  requireAdmin,
  listAllPosts,
  readPost,
  savePost,
  deletePost,
  slugify,
  isValidSlug,
  readingTimeMinutes,
  isPubliclyVisible,
} from "../_lib/store.js";

const ALLOWED_STATUSES = new Set(["draft", "scheduled", "published"]);

export default async function handler(req, res) {
  try {
    const session = await requireAdmin(req);
    if (!session) {
      return json(res, 401, { error: "Unauthorized. Please sign in." });
    }

    if (req.method === "GET") {
      const posts = await listAllPosts();
      const now = Date.now();
      return json(res, 200, {
        posts: posts.map((p) => ({
          ...p,
          isLive: isPubliclyVisible(p, now),
        })),
      });
    }

    if (req.method === "POST") {
      const body = await readBody(req);
      const title = String(body.title || "").trim();
      const content = String(body.content || "").trim();
      const excerpt = String(body.excerpt || "").trim().slice(0, 320);
      const coverImage = String(body.coverImage || "").trim();
      const safeCover = /^(https:\/\/|\/api\/media\?key=media(%2F|\/))/i.test(coverImage) ? coverImage : "";
      const category = String(body.category || "Essay").trim().slice(0, 48) || "Essay";
      const status = ALLOWED_STATUSES.has(body.status) ? body.status : "draft";
      const slug = slugify(body.slug || title);

      if (!title) return json(res, 400, { error: "Title is required." });
      if (!isValidSlug(slug)) return json(res, 400, { error: "Please provide a valid URL slug." });

      const existing = await readPost(slug);
      if (existing) {
        return json(res, 409, { error: `A post with slug "${slug}" already exists.` });
      }

      let scheduledAt = null;
      if (status === "scheduled") {
        const parsed = Date.parse(body.scheduledAt || "");
        if (!Number.isFinite(parsed)) {
          return json(res, 400, { error: "Please pick a valid schedule date and time." });
        }
        scheduledAt = new Date(parsed).toISOString();
      }

      const nowIso = new Date().toISOString();
      const post = {
        slug,
        title,
        excerpt,
        coverImage: safeCover,
        category,
        content,
        status,
        readingTime: readingTimeMinutes(content),
        scheduledAt,
        publishedAt: status === "published" ? nowIso : null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await savePost(post);
      return json(res, 201, { post: { ...post, isLive: isPubliclyVisible(post) } });
    }

    if (req.method === "PATCH") {
      const body = await readBody(req);
      const targetSlug = String(body.slug || "").trim().toLowerCase();
      if (!isValidSlug(targetSlug)) {
        return json(res, 400, { error: "Invalid slug." });
      }
      const existing = await readPost(targetSlug);
      if (!existing) {
        return json(res, 404, { error: "Post not found." });
      }

      const nextTitle = body.title !== undefined ? String(body.title).trim() : existing.title;
      const nextContent = body.content !== undefined ? String(body.content).trim() : existing.content;
      const nextExcerpt = body.excerpt !== undefined ? String(body.excerpt).trim().slice(0, 320) : existing.excerpt;
      const rawCover = body.coverImage !== undefined ? String(body.coverImage).trim() : (existing.coverImage || "");
      const nextCover = /^(https:\/\/|\/api\/media\?key=media(%2F|\/))/i.test(rawCover) ? rawCover : "";
      const nextCategory = body.category !== undefined ? String(body.category).trim().slice(0, 48) || "Essay" : existing.category;
      const nextStatus = ALLOWED_STATUSES.has(body.status) ? body.status : existing.status;

      if (!nextTitle) return json(res, 400, { error: "Title cannot be empty." });

      let scheduledAt = existing.scheduledAt || null;
      if (nextStatus === "scheduled") {
        const rawSched = body.scheduledAt !== undefined ? body.scheduledAt : existing.scheduledAt;
        const parsed = Date.parse(rawSched || "");
        if (!Number.isFinite(parsed)) {
          return json(res, 400, { error: "Please pick a valid schedule date and time." });
        }
        scheduledAt = new Date(parsed).toISOString();
      } else {
        scheduledAt = null;
      }

      const nowIso = new Date().toISOString();
      const publishedAt =
        nextStatus === "published" ? existing.publishedAt || nowIso : null;

      const updated = {
        ...existing,
        title: nextTitle,
        excerpt: nextExcerpt,
        coverImage: nextCover,
        category: nextCategory,
        content: nextContent,
        status: nextStatus,
        readingTime: readingTimeMinutes(nextContent),
        scheduledAt,
        publishedAt,
        updatedAt: nowIso,
      };
      await savePost(updated);
      return json(res, 200, { post: { ...updated, isLive: isPubliclyVisible(updated) } });
    }

    if (req.method === "DELETE") {
      const slug = String(req.query?.slug || "").trim().toLowerCase();
      if (!isValidSlug(slug)) {
        return json(res, 400, { error: "Invalid slug." });
      }
      await deletePost(slug);
      return json(res, 200, { ok: true, slug });
    }

    return json(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error("/api/admin/posts failed:", err);
    return json(res, 500, { error: "Server error handling post." });
  }
}
