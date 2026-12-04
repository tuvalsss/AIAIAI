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

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return NextResponse.json({ authed: isAdmin(req), configured: adminConfigured() });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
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
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 401 });
  }

  clearFailedLogins(ip);
  const token = createSessionToken(user.trim());
  const res = NextResponse.json({ ok: true });
  if (token) res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
}
