import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { loadBilling, RevConflict, saveBilling } from "@/lib/billing-store";
import { storeConfigured } from "@/lib/leads-store";
import { sameOrigin } from "@/lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const unauthorized = () => NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: noStore });
const MAX_BYTES = 3_000_000;

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return unauthorized();
  if (!storeConfigured()) return NextResponse.json({ ok: false, error: "store_not_configured" }, { status: 503, headers: noStore });
  try {
    const data = await loadBilling();
    return NextResponse.json({ ok: true, data, email: Boolean(process.env.RESEND_API_KEY) }, { headers: noStore });
  } catch (err) {
    console.error("[admin/billing] load failed", err);
    return NextResponse.json({ ok: false, error: "store_error" }, { status: 500, headers: noStore });
  }
}

export async function PUT(req: NextRequest) {
  if (!isAdmin(req) || !sameOrigin(req)) return unauthorized();
  if (Number(req.headers.get("content-length") || 0) > MAX_BYTES)
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413, headers: noStore });
  const body = (await req.json().catch(() => null)) as { data?: unknown; baseRev?: unknown } | null;
  if (!body || typeof body.baseRev !== "number") return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400, headers: noStore });
  try {
    const data = await saveBilling(body.data, body.baseRev);
    return NextResponse.json({ ok: true, data }, { headers: noStore });
  } catch (err) {
    if (err instanceof RevConflict) return NextResponse.json({ ok: false, error: "conflict" }, { status: 409, headers: noStore });
    console.error("[admin/billing] save failed", err);
    return NextResponse.json({ ok: false, error: "store_error" }, { status: 500, headers: noStore });
  }
}
