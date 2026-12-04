import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Website traffic from Vercel Web Analytics (cookieless, counted by Vercel,
 * no storage quota used on our side). Needs:
 *  - Web Analytics enabled on the project (Vercel dashboard > Analytics > Enable)
 *  - VERCEL_ANALYTICS_TOKEN: a Vercel access token scoped to this team
 */

const API = "https://api.vercel.com/v1/query/web-analytics/visits/aggregate";
const PROJECT_ID = process.env.ANALYTICS_PROJECT_ID || process.env.VERCEL_PROJECT_ID || "prj_nJmKGItdbhAq26cG0jgS4HtzfAGn";
const TEAM_ID = process.env.ANALYTICS_TEAM_ID || "team_FA5oSCXV4esMRzSYmUkD1y8d";

const RANGES: Record<string, { ms: number; bucket: "hour" | "day" }> = {
  "24h": { ms: 24 * 3600_000, bucket: "hour" },
  "7d": { ms: 7 * 86400_000, bucket: "day" },
  "30d": { ms: 30 * 86400_000, bucket: "day" },
  "90d": { ms: 90 * 86400_000, bucket: "day" },
};

const DIMENSIONS = ["requestPath", "referrerHostname", "country", "deviceType", "utmSource", "utmCampaign", "browserName", "osName"] as const;

type Row = Record<string, unknown>;
export type StatPoint = { key: string; views: number; visitors: number | null };

const num = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v !== "" && !isNaN(+v) ? +v : null);
const views = (r: Row) => num(r.total) ?? num(r.pageviews) ?? num(r.pageViews) ?? num(r.views) ?? num(r.count) ?? num(r.value) ?? 0;
const visitors = (r: Row) => num(r.devices) ?? num(r.visitors) ?? num(r.uniqueVisitors) ?? num(r.uniques) ?? null;

async function query(token: string, by: string, since: Date, until: Date, limit: number): Promise<Row[]> {
  const q = new URLSearchParams({
    projectId: PROJECT_ID,
    teamId: TEAM_ID,
    since: since.toISOString(),
    until: until.toISOString(),
    limit: String(limit),
  });
  q.append("by", by);
  const res = await fetch(`${API}?${q}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const err = new Error(`vercel_${res.status}`);
    (err as Error & { detail?: string }).detail = text.slice(0, 300);
    throw err;
  }
  const json = (await res.json()) as { data?: Row[] };
  return Array.isArray(json.data) ? json.data : [];
}

const cache = new Map<string, { at: number; body: unknown }>();

export async function GET(req: NextRequest) {
  if (!isAdmin(req)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  if (!token) return NextResponse.json({ ok: false, error: "not_configured" });

  const rangeKey = req.nextUrl.searchParams.get("range") || "7d";
  const range = RANGES[rangeKey] || RANGES["7d"];
  const hit = cache.get(rangeKey);
  if (hit && Date.now() - hit.at < 5 * 60_000) return NextResponse.json(hit.body);

  const until = new Date();
  const since = new Date(until.getTime() - range.ms);

  try {
    const [series, overall, ...groups] = await Promise.all([
      query(token, range.bucket, since, until, 200),
      // One group for the whole range: true unique visitors, not a sum of daily uniques.
      query(token, "environment", since, until, 5),
      ...DIMENSIONS.map((d) => query(token, d, since, until, 10)),
    ]);

    const timeline: StatPoint[] = series
      .map((r) => ({ key: String(r.timestamp ?? r[range.bucket] ?? r.key ?? ""), views: views(r), visitors: visitors(r) }))
      .filter((p) => p.key)
      .sort((a, b) => a.key.localeCompare(b.key));

    const breakdowns: Record<string, StatPoint[]> = {};
    DIMENSIONS.forEach((d, i) => {
      breakdowns[d] = groups[i]
        .map((r) => ({ key: String(r[d] ?? r.key ?? "") || "(ישיר / לא ידוע)", views: views(r), visitors: visitors(r) }))
        .sort((a, b) => b.views - a.views);
    });

    const prod = overall.find((r) => r.environment === "production") || overall[0];
    const totalViews = prod ? views(prod) : timeline.reduce((s, p) => s + p.views, 0);
    const totalVisitors = prod ? visitors(prod) : null;

    const body = {
      ok: true,
      range: rangeKey,
      bucket: range.bucket,
      totals: { views: totalViews, visitors: totalVisitors },
      timeline,
      breakdowns,
      sample: series[0] ? Object.keys(series[0]) : [],
    };
    cache.set(rangeKey, { at: Date.now(), body });
    return NextResponse.json(body);
  } catch (err) {
    const e = err as Error & { detail?: string };
    console.error("[admin/stats]", e.message, e.detail);
    const notEnabled = /web_analytics_not_enabled/.test(e.detail || "");
    return NextResponse.json({ ok: false, error: notEnabled ? "not_enabled" : e.message, detail: e.detail });
  }
}
