import {
  json,
  readBody,
  readAdmin,
  writeAdmin,
  hashPassword,
  timingSafeEqualStr,
  createSessionToken,
  makeSessionCookie,
} from "../_lib/store.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return json(res, 405, { error: "Method not allowed" });
  }
  try {
    const existing = await readAdmin();
    if (existing) {
      return json(res, 403, { error: "Admin account is already initialized." });
    }

    const expectedCode = process.env.ADMIN_SETUP_CODE || "";
    if (!expectedCode) {
      return json(res, 500, { error: "Server setup code is not configured." });
    }

    const body = await readBody(req);
    const setupCode = String(body.setupCode || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!timingSafeEqualStr(setupCode, expectedCode)) {
      return json(res, 403, { error: "Invalid one-time setup code." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json(res, 400, { error: "Please enter a valid email address." });
    }
    if (password.length < 10) {
      return json(res, 400, { error: "Password must be at least 10 characters long." });
    }

    await writeAdmin({
      email,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    });

    const token = createSessionToken(email);
    return json(
      res,
      201,
      { ok: true, email },
      { "Set-Cookie": makeSessionCookie(token) }
    );
  } catch (err) {
    console.error("POST /api/admin/setup failed:", err);
    return json(res, 500, { error: "Failed to complete setup." });
  }
}
