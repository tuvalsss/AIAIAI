import type { NextRequest } from "next/server";

/**
 * Small request guards shared by the public API routes.
 *
 * Limits are kept in memory per function instance. They are a first line of
 * defence (Vercel's firewall sits in front); they stop a single client from
 * hammering one instance and cap what any one instance will spend.
 */

/** The client IP as Vercel sees it. Vercel sets these headers itself, so a client cannot spoof them. */
export function clientIp(req: NextRequest): string {
  return (
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "anon"
  );
}

/**
 * True when the request comes from a page on this same site. Browsers always
 * send Origin on a cross-site or POST fetch, so a page on another site cannot
 * use our endpoints. (Scripts can forge headers; the rate limits cover those.)
 */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!origin || !host) return req.headers.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

type Bucket = { count: number; reset: number };

/** Fixed-window counter: `hit(key)` returns true once `key` went over `limit` within `windowMs`. */
export function limiter(limit: number, windowMs: number, maxKeys = 10_000) {
  const buckets = new Map<string, Bucket>();
  return {
    hit(key: string): boolean {
      const now = Date.now();
      const b = buckets.get(key);
      if (!b || b.reset < now) {
        if (buckets.size >= maxKeys) {
          for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
          if (buckets.size >= maxKeys) buckets.clear();
        }
        buckets.set(key, { count: 1, reset: now + windowMs });
        return false;
      }
      b.count += 1;
      return b.count > limit;
    },
    peek(key: string): boolean {
      const b = buckets.get(key);
      return Boolean(b && b.reset >= Date.now() && b.count > limit);
    },
    clear(key: string) {
      buckets.delete(key);
    },
  };
}
