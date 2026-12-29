import crypto from "node:crypto";
import { put, get, list, del } from "@vercel/blob";

const ADMIN_KEY = "auth/admin.json";
const POSTS_PREFIX = "posts/";
const COOKIE_NAME = "at_blog_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getSessionSecret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) {
    throw new Error("SESSION_SECRET environment variable is missing or too short.");
  }
  return s;
}

export function json(res, status, payload, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

export async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(keyHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function timingSafeEqualStr(a, b) {
  const ab = Buffer.from(String(a || ""), "utf8");
  const bb = Buffer.from(String(b || ""), "utf8");
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function createSessionToken(email) {
  const payload = Buffer.from(
    JSON.stringify({ email: String(email).toLowerCase(), exp: Date.now() + SESSION_TTL_MS })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
  if (!timingSafeEqualStr(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data?.email || !data?.exp || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req.headers?.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function makeSessionCookie(token) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secure = process.env.VERCEL_ENV === "development" ? "" : "; Secure";
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export function clearSessionCookie() {
  const secure = process.env.VERCEL_ENV === "development" ? "" : "; Secure";
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${secure}`;
}

export async function readPrivateJson(pathname) {
  try {
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return null;
    const text = await new Response(result.stream).text();
    return JSON.parse(text);
  } catch (err) {
    if (err?.name === "BlobNotFoundError" || String(err?.message || "").includes("404")) {
      return null;
    }
    throw err;
  }
}

export async function writePrivateJson(pathname, data) {
  return put(pathname, JSON.stringify(data, null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json; charset=utf-8",
    cacheControlMaxAge: 0,
  });
}

export async function readAdmin() {
  return readPrivateJson(ADMIN_KEY);
}

export async function writeAdmin(adminObj) {
  return writePrivateJson(ADMIN_KEY, adminObj);
}

export async function requireAdmin(req) {
  const cookies = parseCookies(req);
  const session = verifySessionToken(cookies[COOKIE_NAME]);
  if (!session) return null;
  const admin = await readAdmin();
  if (!admin || admin.email !== session.email) return null;
  return session;
}

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function isValidSlug(slug) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
}

export function readingTimeMinutes(markdown) {
  const words = String(markdown || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`[\]()-]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function isPubliclyVisible(post, now = Date.now()) {
  if (!post) return false;
  if (post.status === "published") return true;
  if (post.status === "scheduled" && post.scheduledAt) {
    const t = Date.parse(post.scheduledAt);
    return Number.isFinite(t) && t <= now;
  }
  return false;
}

export function effectiveDate(post) {
  return post.publishedAt || post.scheduledAt || post.updatedAt || post.createdAt;
}

export async function readPost(slug) {
  if (!isValidSlug(slug)) return null;
  return readPrivateJson(`${POSTS_PREFIX}${slug}.json`);
}

export async function savePost(post) {
  if (!isValidSlug(post.slug)) {
    throw new Error("Invalid slug format. Use lowercase letters, numbers, and hyphens.");
  }
  return writePrivateJson(`${POSTS_PREFIX}${post.slug}.json`, post);
}

export async function deletePost(slug) {
  if (!isValidSlug(slug)) {
    throw new Error("Invalid slug.");
  }
  await del(`${POSTS_PREFIX}${slug}.json`);
}

export async function listAllPosts() {
  const { blobs } = await list({ prefix: POSTS_PREFIX });
  const jsonBlobs = blobs.filter((b) => b.pathname.endsWith(".json"));
  const posts = await Promise.all(
    jsonBlobs.map(async (b) => {
      try {
        return await readPrivateJson(b.pathname);
      } catch {
        return null;
      }
    })
  );
  return posts
    .filter(Boolean)
    .sort((a, b) => Date.parse(effectiveDate(b) || 0) - Date.parse(effectiveDate(a) || 0));
}
