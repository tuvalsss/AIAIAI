import { NextRequest, NextResponse } from "next/server";
import { saveLead, storeConfigured, type LeadContext } from "@/lib/leads-store";
import { clientIp, limiter, sameOrigin } from "@/lib/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Lead intake. Every lead is saved to the site's private Blob store and shown
 * in /admin. Optional extra channels, used together when set:
 *  - RESEND_API_KEY + CONTACT_TO_EMAIL: email via Resend (CONTACT_FROM_EMAIL optional)
 *  - LEADS_WEBHOOK_URL: JSON POST to Make / Zapier / n8n / Google Sheets webhook
 * Every lead is also written to the function log as a last-resort record.
 */

type Lead = {
  name: string;
  phone: string;
  email: string;
  business: string;
  message: string;
  source: string;
};

// Per IP: 5 leads per 10 minutes. Per instance: 40 leads per hour in total, which
// keeps a spam wave from filling the lead store (the Blob plan has a monthly quota).
const perIp = limiter(5, 10 * 60_000);
const perInstance = limiter(40, 60 * 60_000);
// The same phone + message twice within 10 minutes is a double submit, not a new lead.
const recent = limiter(0, 10 * 60_000);

const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

function parseUA(ua: string) {
  const device = /iPad|Tablet/i.test(ua) ? "טאבלט" : /Mobi|Android|iPhone/i.test(ua) ? "נייד" : "מחשב";
  const os = /iPhone|iPad|iOS/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Mac OS X|Macintosh/i.test(ua)
          ? "macOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : "";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /SamsungBrowser/.test(ua)
      ? "Samsung"
      : /Chrome\//.test(ua) && !/Chromium/.test(ua)
        ? "Chrome"
        : /Firefox\//.test(ua)
          ? "Firefox"
          : /Safari\//.test(ua)
            ? "Safari"
            : "";
  return { device, os, browser };
}

function buildContext(raw: unknown, req: NextRequest, ip: string): LeadContext {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const s = (v: unknown, max = 300) => clean(v, max) || undefined;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined);
  const decode = (v: string | null) => {
    if (!v) return undefined;
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  return {
    landing: s(c.landing),
    page: s(c.page),
    referrer: s(c.referrer),
    utmSource: s(c.utmSource, 100),
    utmMedium: s(c.utmMedium, 100),
    utmCampaign: s(c.utmCampaign, 150),
    utmTerm: s(c.utmTerm, 150),
    utmContent: s(c.utmContent, 150),
    gclid: s(c.gclid, 200),
    pages: n(c.pages),
    paths: Array.isArray(c.paths) ? c.paths.slice(-15).map((p) => clean(p, 120)).filter(Boolean) : undefined,
    secondsOnSite: n(c.secondsOnSite),
    lang: s(c.lang, 20),
    ...parseUA(req.headers.get("user-agent") || ""),
    country: req.headers.get("x-vercel-ip-country") || undefined,
    region: req.headers.get("x-vercel-ip-country-region") || undefined,
    city: decode(req.headers.get("x-vercel-ip-city")),
    ip,
  };
}

async function sendEmail(lead: Lead): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!key || !to) return false;
  const { Resend } = await import("resend");
  const resend = new Resend(key);
  const rows = [
    ["שם", lead.name],
    ["טלפון", lead.phone],
    ["אימייל", lead.email || "-"],
    ["סוג עסק", lead.business || "-"],
    ["הודעה", lead.message || "-"],
    ["מקור", lead.source],
  ]
    .map(([k, v]) => `<tr><td style="padding:6px 10px;color:#64748b">${k}</td><td style="padding:6px 10px;font-weight:600">${escapeHtml(v)}</td></tr>`)
    .join("");
  const { error } = await resend.emails.send({
    from: process.env.CONTACT_FROM_EMAIL || "3AI Leads <onboarding@resend.dev>",
    to: to.split(",").map((s) => s.trim()),
    replyTo: lead.email || undefined,
    subject: `ליד חדש מהאתר: ${lead.name} (${lead.business || "לא צוין"})`,
    html: `<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px"><h2>ליד חדש מ-3ai.co.il</h2><table>${rows}</table><p><a href="https://wa.me/972${lead.phone.replace(/\D/g, "").replace(/^0/, "")}">פתח שיחת WhatsApp עם הליד</a></p></div>`,
  });
  if (error) {
    console.error("[contact] resend error", error);
    return false;
  }
  return true;
}

async function sendWebhook(lead: Lead): Promise<boolean> {
  const url = process.env.LEADS_WEBHOOK_URL;
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...lead, receivedAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch (err) {
    console.error("[contact] webhook error", err);
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const ip = clientIp(req);
  if (perIp.hit(ip)) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  if (Number(req.headers.get("content-length") || 0) > 20_000) {
    return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  }

  let raw: Record<string, unknown>;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  // Honeypot: real users never fill this field.
  if (clean(raw.website, 50)) return NextResponse.json({ ok: true, delivered: true });

  const lead: Lead = {
    name: clean(raw.name, 80),
    phone: clean(raw.phone, 30),
    email: clean(raw.email, 120),
    business: clean(raw.business, 60),
    message: clean(raw.message, 2000),
    source: clean(raw.source, 60) || "website-form",
  };

  if (lead.name.length < 2 || lead.phone.replace(/\D/g, "").length < 9) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 422 });
  }
  if (lead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) {
    return NextResponse.json({ ok: false, error: "invalid_email" }, { status: 422 });
  }

  if (recent.hit(`${lead.phone.replace(/\D/g, "")}|${lead.message.slice(0, 200)}`)) {
    return NextResponse.json({ ok: true, delivered: true });
  }
  if (perInstance.hit("*")) {
    console.warn("[contact] instance lead cap reached", JSON.stringify({ ...lead, ip }));
    return NextResponse.json({ ok: false, error: "busy" }, { status: 429 });
  }

  console.info("[contact] new lead", JSON.stringify({ ...lead, ip }));

  const saveToStore = async () => {
    if (!storeConfigured()) return false;
    try {
      await saveLead({ ...lead, ctx: buildContext(raw.ctx, req, ip) });
      return true;
    } catch (err) {
      console.error("[contact] store error", err);
      return false;
    }
  };

  const [saved, emailed, hooked] = await Promise.all([saveToStore(), sendEmail(lead), sendWebhook(lead)]);
  return NextResponse.json({ ok: true, delivered: saved || emailed || hooked });
}
