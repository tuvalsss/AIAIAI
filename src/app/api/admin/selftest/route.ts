// TEMPORARY: end-to-end check of the lead store on a real deployment. Removed after verification.
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { deleteLeads, listLeads, saveLead, setRead } from "@/lib/leads-store";
import { adminConfigured, createSessionToken, verifySessionToken } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key");
  if (!key || key !== process.env.ADMIN_SESSION_SECRET) return NextResponse.json({ ok: false }, { status: 404 });
  const steps: Record<string, unknown> = {};
  try {
    steps.configured = adminConfigured();
    steps.userHash = createHash("sha256").update(process.env.ADMIN_USER || "").digest("hex").slice(0, 8);
    steps.passHash = createHash("sha256").update(process.env.ADMIN_PASSWORD || "").digest("hex").slice(0, 8);
    const tok = createSessionToken("selftest");
    steps.session = verifySessionToken(tok) && !verifySessionToken(tok + "x");
    const before = await listLeads();
    steps.before = before.map((l) => ({ id: l.id, name: l.name, read: l.read, createdAt: l.createdAt }));
    const lead = await saveLead({ name: "בדיקת מערכת", phone: "0500000000", email: "", business: "בדיקה", message: "selftest", source: "selftest", ctx: { device: "test" } });
    steps.saved = lead.id;
    steps.afterSave = (await listLeads()).some((l) => l.id === lead.id);
    steps.markRead = await setRead([lead.id], true);
    steps.readFlag = (await listLeads()).find((l) => l.id === lead.id)?.read;
    steps.deleted = await deleteLeads([lead.id]);
    steps.afterDelete = (await listLeads()).some((l) => l.id === lead.id);
    return NextResponse.json({ ok: true, steps });
  } catch (err) {
    return NextResponse.json({ ok: false, steps, error: String(err) });
  }
}
