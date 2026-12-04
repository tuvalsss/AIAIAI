import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { deleteLeads, listLeads, setRead, storeConfigured } from "@/lib/leads-store";
import { sameOrigin } from "@/lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const unauthorized = () => NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: noStore });

function ids(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x).slice(0, 40)).filter(Boolean).slice(0, 500) : [];
}

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return unauthorized();
  if (!storeConfigured()) return NextResponse.json({ ok: false, error: "store_not_configured" }, { status: 503, headers: noStore });
  try {
    const leads = await listLeads();
    return NextResponse.json({ ok: true, leads }, { headers: noStore });
  } catch (err) {
    console.error("[admin/leads] list failed", err);
    return NextResponse.json({ ok: false, error: "store_error" }, { status: 500, headers: noStore });
  }
}

export async function PATCH(req: NextRequest) {
  if (!isAdmin(req) || !sameOrigin(req)) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { ids?: unknown; read?: unknown };
  try {
    const changed = await setRead(ids(body.ids), Boolean(body.read));
    return NextResponse.json({ ok: true, changed }, { headers: noStore });
  } catch (err) {
    console.error("[admin/leads] update failed", err);
    return NextResponse.json({ ok: false, error: "store_error" }, { status: 500, headers: noStore });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAdmin(req) || !sameOrigin(req)) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { ids?: unknown };
  try {
    const deleted = await deleteLeads(ids(body.ids));
    return NextResponse.json({ ok: true, deleted }, { headers: noStore });
  } catch (err) {
    console.error("[admin/leads] delete failed", err);
    return NextResponse.json({ ok: false, error: "store_error" }, { status: 500, headers: noStore });
  }
}
