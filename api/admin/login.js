import {
  json,
  readBody,
  readAdmin,
  verifyPassword,
  timingSafeEqualStr,
  createSessionToken,
  makeSessionCookie,
} from "../_lib/store.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return json(res, 405, { error: "Method not allowed" });
  }
  try {
    const admin = await readAdmin();
    if (!admin) {
      return json(res, 400, { error: "Admin account is not set up yet." });
    }
    const body = await readBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    const emailOk = timingSafeEqualStr(email, admin.email);
    const passOk = verifyPassword(password, admin.passwordHash);
    if (!emailOk || !passOk) {
      return json(res, 401, { error: "Invalid email or password." });
    }

    const token = createSessionToken(admin.email);
    return json(
      res,
      200,
      { ok: true, email: admin.email },
      { "Set-Cookie": makeSessionCookie(token) }
    );
  } catch (err) {
    console.error("POST /api/admin/login failed:", err);
    return json(res, 500, { error: "Unable to sign in right now." });
  }
}
