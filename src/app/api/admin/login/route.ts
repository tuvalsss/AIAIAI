import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  adminConfigured,
  checkCredentials,
  clearFailedLogins,
  createSessionToken,
  isAdmin,
  loginBlocked,
  recordFailedLogin,
  sessionCookieOptions,
} from "@/lib/admin-auth";
import { clientIp, sameOrigin } from "@/lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return NextResponse.json({ authed: isAdmin(req), configured: adminConfigured() });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const ip = clientIp(req);
  if (!adminConfigured()) return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });
  if (loginBlocked(ip)) return NextResponse.json({ ok: false, error: "blocked" }, { status: 429 });

  let body: { user?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }
  const user = String(body.user ?? "").slice(0, 100);
  const password = String(body.password ?? "").slice(0, 200);

  if (!checkCredentials(user, password)) {
    recordFailedLogin(ip);
    // Slow every wrong guess down, so even a slow distributed attack gets nowhere.
    await new Promise((r) => setTimeout(r, 1500 + Math.random() * 500));
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 401 });
  }

  clearFailedLogins(ip);
  const token = createSessionToken(user.trim());
  const res = NextResponse.json({ ok: true });
  if (token) res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
}
