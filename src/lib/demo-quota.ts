import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { DEFAULT_DAILY_SITE_LIMIT, parseQuotaState, reserveDailyQuota, type QuotaResult } from "./demo-quota-core";

// One quota object per environment; initialized once by scripts/init-demo-quota.mjs.
// Never initialize/reset it from the public route. CAS is required for every grant.
const quotaPath = () => `meta/demo-quota-v1-${process.env.VERCEL_ENV === "production" ? "production" : "preview"}.json`;
const denied = new Map<string, QuotaResult>();
let siteDenied: QuotaResult | undefined;

export async function reserveLiveDemo(headers: Headers): Promise<QuotaResult> {
  const secret = process.env.DEMO_QUOTA_SECRET || process.env.BLOB_READ_WRITE_TOKEN;
  if (!secret || !process.env.BLOB_READ_WRITE_TOKEN) throw new Error("Quota not configured");
  // On Vercel this header is supplied by the platform. No browser-provided IDs.
  const rawIp = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "";
  const ip = isIP(rawIp) ? rawIp.toLowerCase() : "unknown";
  const visitor = createHmac("sha256", secret).update(ip).digest("hex");
  const now = Date.now();
  if (siteDenied && siteDenied.resetAt > now) return { ...siteDenied, retryAfter: Math.ceil((siteDenied.resetAt - now) / 1000) };
  const existing = denied.get(visitor);
  if (existing && existing.resetAt > now) return { ...existing, retryAfter: Math.ceil((existing.resetAt - now) / 1000) };
  if (denied.size >= 1000) denied.clear();
  const limit = Number(process.env.DEMO_SITE_DAILY_LIMIT || DEFAULT_DAILY_SITE_LIMIT);
  const pathname = quotaPath();
  const result = await reserveDailyQuota({
    async read() {
      const blob = await get(pathname, { access: "private", useCache: false });
      if (!blob || blob.statusCode !== 200 || !blob.blob.etag) throw new Error("Quota state missing");
      const state = parseQuotaState(await new Response(blob.stream).json());
      return { state, etag: blob.blob.etag };
    },
    async replace(state, etag) {
      try {
        await put(pathname, JSON.stringify(state), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, ifMatch: etag });
        return true;
      } catch (err) {
        if (err instanceof BlobPreconditionFailedError) return false;
        throw err;
      }
    },
  }, visitor, now, limit);
  if (!result.allowed) {
    if (result.reason === "site") siteDenied = result;
    else denied.set(visitor, result);
  } else if (result.remaining === 0) {
    denied.set(visitor, { ...result, allowed: false, reason: "visitor" });
  }
  return result;
}
