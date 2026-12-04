import { NextRequest, NextResponse } from "next/server";
import { today } from "@/lib/billing";
import { loadBilling } from "@/lib/billing-store";
import { currentClient } from "@/lib/portal-auth";
import { buildPortalView } from "@/lib/portal-view";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

/** The logged-in client's own projects, payments and payment requests. Nothing about anyone else. */
export async function GET(req: NextRequest) {
  try {
    const acc = await currentClient(req);
    if (!acc) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: noStore });
    const view = buildPortalView(await loadBilling(), acc.clientId, today());
    if (!view) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: noStore });
    return NextResponse.json({ ok: true, view }, { headers: noStore });
  } catch (err) {
    console.error("[portal/data] failed", err);
    return NextResponse.json({ ok: false, error: "store_error" }, { status: 500, headers: noStore });
  }
}
