import { json, readAdmin, requireAdmin } from "../_lib/store.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return json(res, 405, { error: "Method not allowed" });
  }
  try {
    const admin = await readAdmin();
    if (!admin) {
      return json(res, 200, { initialized: false, authenticated: false });
    }
    const session = await requireAdmin(req);
    return json(res, 200, {
      initialized: true,
      authenticated: Boolean(session),
      email: session ? session.email : undefined,
    });
  } catch (err) {
    console.error("GET /api/admin/status failed:", err);
    return json(res, 500, { error: "Unable to check admin status." });
  }
}
