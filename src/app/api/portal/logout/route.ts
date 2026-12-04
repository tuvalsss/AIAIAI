import { NextResponse } from "next/server";
import { CLIENT_COOKIE, clientCookieOptions } from "@/lib/portal-auth";

export const runtime = "nodejs";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(CLIENT_COOKIE, "", { ...clientCookieOptions, maxAge: 0 });
  return res;
}
