import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { docTotals, money } from "@/lib/billing";
import { loadBilling } from "@/lib/billing-store";
import { sameOrigin } from "@/lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Emails a payment request with its PDF attached, through Resend.
 * Needs RESEND_API_KEY, and BILLING_FROM_EMAIL on a domain verified in Resend
 * (e.g. "3AI <billing@3ai.co.il>").
 */

const noStore = { "Cache-Control": "no-store" };
const EMAIL = /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[a-z]{2,}$/i;

export async function POST(req: NextRequest) {
  if (!isAdmin(req) || !sameOrigin(req)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401, headers: noStore });
  const key = process.env.RESEND_API_KEY;
  const from = process.env.BILLING_FROM_EMAIL || process.env.CONTACT_FROM_EMAIL;
  if (!key || !from) return NextResponse.json({ ok: false, error: "email_not_configured" }, { status: 503, headers: noStore });
  if (Number(req.headers.get("content-length") || 0) > 6_000_000)
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413, headers: noStore });

  const body = (await req.json().catch(() => null)) as { docId?: string; to?: string; pdf?: string; message?: string } | null;
  const to = String(body?.to || "").trim();
  if (!body?.docId || !EMAIL.test(to)) return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400, headers: noStore });
  if (!body.pdf || !/^[A-Za-z0-9+/=]+$/.test(body.pdf)) return NextResponse.json({ ok: false, error: "bad_pdf" }, { status: 400, headers: noStore });

  const data = await loadBilling();
  const doc = data.docs.find((d) => d.id === body.docId && !d.canceled);
  if (!doc) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404, headers: noStore });

  const origin = req.headers.get("origin") || "";
  const link = origin ? `${origin}/d/${doc.token}` : "";
  const total = money(docTotals(doc).total);
  const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
  const note = String(body.message || "").slice(0, 1000);

  const { Resend } = await import("resend");
  const { error } = await new Resend(key).emails.send({
    from,
    to,
    replyTo: doc.businessSnapshot.email || undefined,
    subject: `דרישת תשלום מס׳ ${doc.number} מ-${doc.businessSnapshot.businessName}`,
    html: `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">
<p>שלום ${esc(doc.clientSnapshot.contactName || doc.clientSnapshot.name)},</p>
${note ? `<p style="white-space:pre-line">${esc(note)}</p>` : ""}
<p>מצורפת דרישת תשלום מס׳ ${doc.number} על סך <b>${total}</b>, לתשלום עד ${doc.dueDate.split("-").reverse().join("/")}.</p>
${link ? `<p><a href="${link}">לצפייה במסמך</a></p>` : ""}
<p>תודה,<br>${esc(doc.businessSnapshot.businessName)}</p></div>`,
    attachments: [{ filename: `payment-request-${doc.number}.pdf`, content: body.pdf }],
  });
  if (error) {
    console.error("[billing/send] resend error", error);
    return NextResponse.json({ ok: false, error: "send_failed" }, { status: 502, headers: noStore });
  }
  return NextResponse.json({ ok: true }, { headers: noStore });
}
