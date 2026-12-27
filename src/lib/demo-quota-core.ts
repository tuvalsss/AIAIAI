/** A single, versioned daily budget shared by all public demos. No raw IPs. */
export const DAILY_VISITOR_LIMIT = 10;
export const DEFAULT_DAILY_SITE_LIMIT = 40;
export type QuotaState = { day: string; total: number; visitors: Record<string, number> };
export type QuotaStore = {
  read: () => Promise<{ state: QuotaState; etag: string }>;
  replace: (state: QuotaState, etag: string) => Promise<boolean>;
};
export type QuotaResult = { allowed: boolean; remaining: number; retryAfter: number; resetAt: number; reason?: "visitor" | "site" };

export function parseQuotaState(value: unknown): QuotaState {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid quota state");
  const s = value as Partial<QuotaState>;
  if (typeof s.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s.day) || typeof s.total !== "number" || !Number.isSafeInteger(s.total) || s.total < 0 || !s.visitors || typeof s.visitors !== "object" || Array.isArray(s.visitors)) throw new Error("Invalid quota state");
  const entries = Object.entries(s.visitors);
  if (entries.length > 1000 || entries.some(([key, count]) => !/^[a-f0-9]{64}$/.test(key) || !Number.isSafeInteger(count) || count < 1 || count > DAILY_VISITOR_LIMIT) || entries.reduce((sum, [, count]) => sum + count, 0) !== s.total) throw new Error("Invalid quota counters");
  return { day: s.day, total: s.total, visitors: s.visitors };
}

/** An allowance is consumed BEFORE a provider call. Never refund a failed call. */
export async function reserveDailyQuota(store: QuotaStore, visitor: string, now = Date.now(), siteLimit = DEFAULT_DAILY_SITE_LIMIT): Promise<QuotaResult> {
  if (!/^[a-f0-9]{64}$/.test(visitor) || !Number.isInteger(siteLimit) || siteLimit < 1 || siteLimit > 1000) throw new Error("Invalid quota configuration");
  const day = new Date(now).toISOString().slice(0, 10);
  const resetAt = Date.parse(`${day}T00:00:00Z`) + 86_400_000;
  const retryAfter = Math.max(1, Math.ceil((resetAt - now) / 1000));
  for (let attempt = 0; attempt < 8; attempt++) {
    const { state, etag } = await store.read();
    if (!etag || state.day > day) throw new Error("Quota state unavailable");
    const today = state.day === day ? state : { day, total: 0, visitors: {} };
    const used = today.visitors[visitor] ?? 0;
    if (used >= DAILY_VISITOR_LIMIT) return { allowed: false, remaining: 0, retryAfter, resetAt, reason: "visitor" };
    if (today.total >= siteLimit) return { allowed: false, remaining: 0, retryAfter, resetAt, reason: "site" };
    const next = { day, total: today.total + 1, visitors: { ...today.visitors, [visitor]: used + 1 } };
    if (await store.replace(next, etag)) return { allowed: true, remaining: DAILY_VISITOR_LIMIT - used - 1, retryAfter, resetAt };
  }
  throw new Error("Quota busy");
}
