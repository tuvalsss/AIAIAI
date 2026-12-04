import { NextRequest, NextResponse } from "next/server";
import {
  CLIENT_COOKIE,
  burnPasswordCheck,
  clearPortalFailures,
  clientCookieOptions,
  createClientToken,
  currentClient,
  loadAccounts,
  portalConfigured,
  portalLoginBlocked,
  recordPortalFailure,
  saveAccounts,
  verifyPassword,
} from "@/lib/portal-auth";
import { storeConfigured } from "@/lib/leads-store";
import { clientIp, sameOrigin } from "@/lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const acc = await currentClient(req).catch(() => null);
  return NextResponse.json({ authed: Boolean(acc) }, { headers: noStore });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  if (!portalConfigured() || !storeConfigured()) return NextResponse.json({ ok: false, error: "not_configured" }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { user?: unknown; password?: unknown } | null;
  if (!body) return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  const username = String(body.user ?? "").trim().toLowerCase().slice(0, 60);
  const password = String(body.password ?? "").slice(0, 200);
  const ip = clientIp(req);
  if (portalLoginBlocked(ip, username)) return NextResponse.json({ ok: false, error: "blocked" }, { status: 429 });

  let accounts;
  try {
    accounts = await loadAccounts();
  } catch (err) {
    console.error("[portal/login] load failed", err);
    return NextResponse.json({ ok: false, error: "store_error" }, { status: 500 });
  }
  const acc = accounts.find((a) => a.username === username);
  const ok = acc && acc.enabled ? await verifyPassword(password, acc).catch(() => false) : await burnPasswordCheck(password).then(() => false);

  if (!ok || !acc) {
    recordPortalFailure(ip, username);
    await new Promise((r) => setTimeout(r, 1200 + Math.random() * 600));
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 401 });
  }

  clearPortalFailures(ip, username);
  acc.lastLoginAt = new Date().toISOString();
  await saveAccounts(accounts).catch((err) => console.error("[portal/login] lastLogin save failed", err));
  const token = createClientToken(acc);
  const res = NextResponse.json({ ok: true }, { headers: noStore });
  if (token) res.cookies.set(CLIENT_COOKIE, token, clientCookieOptions);
  return res;
}
