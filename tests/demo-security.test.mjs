import test from "node:test";
import assert from "node:assert/strict";
import { parseDemoRequest, parseLeadResult, validateDemoReply } from "../src/lib/demo-validation.ts";
import { reserveDailyQuota, parseQuotaState } from "../src/lib/demo-quota-core.ts";

const today = Date.parse("2026-12-27T12:00:00Z");
const a = "a".repeat(64), b = "b".repeat(64);
function memoryStore(initial = { day: "2026-12-27", total: 0, visitors: {} }) {
  let state = structuredClone(initial), version = 0;
  return {
    async read() { return { state: structuredClone(state), etag: String(version) }; },
    async replace(next, etag) {
      if (etag !== String(version)) return false;
      state = structuredClone(next); version++; return true;
    },
    snapshot() { return structuredClone(state); },
  };
}

test("ten live authorizations across demos; eleventh denied; resets next UTC day", async () => {
  const store = memoryStore();
  for (let i = 0; i < 10; i++) {
    const r = await reserveDailyQuota(store, a, today);
    assert.equal(r.allowed, true); assert.equal(r.remaining, 9 - i);
  }
  const blocked = await reserveDailyQuota(store, a, today);
  assert.equal(blocked.allowed, false); assert.equal(blocked.reason, "visitor");
  assert.equal(blocked.retryAfter, 43200);
  assert.equal((await reserveDailyQuota(store, b, today)).allowed, true);
  assert.equal((await reserveDailyQuota(store, a, today + 86_400_000)).remaining, 9);
});

test("site budget is independent of IP", async () => {
  const store = memoryStore();
  await reserveDailyQuota(store, a, today, 2);
  await reserveDailyQuota(store, b, today, 2);
  assert.equal((await reserveDailyQuota(store, a, today, 2)).reason, "site");
});

test("concurrent reservations cannot exceed ten; conflicts fail closed", async () => {
  const store = memoryStore();
  const results = await Promise.allSettled(Array.from({ length: 30 }, () => reserveDailyQuota(store, a, today)));
  assert.ok(results.filter((r) => r.status === "fulfilled" && r.value.allowed).length <= 10);
  assert.ok(store.snapshot().visitors[a] <= 10);
  while (store.snapshot().visitors[a] < 10) await reserveDailyQuota(store, a, today);
  assert.equal((await reserveDailyQuota(store, a, today)).allowed, false);
});

test("quota read/write failures and corrupt state do not authorize live use", async () => {
  await assert.rejects(reserveDailyQuota({ read: async () => { throw new Error("unavailable"); }, replace: async () => true }, a, today));
  await assert.rejects(reserveDailyQuota({ read: async () => ({ state: { day: "2026-12-27", total: 0, visitors: {} }, etag: "1" }), replace: async () => false }, a, today));
  assert.throws(() => parseQuotaState({ day: "2026-12-27", total: 2, visitors: {} }));
});

test("strict request parsing; visitor-supplied non-user roles discarded", () => {
  assert.equal(parseDemoRequest(null), null);
  assert.equal(parseDemoRequest({ demo: "other" }), null);
  assert.equal(parseDemoRequest({ demo: "leads", input: {} }), null);
  const r = parseDemoRequest({ demo: "whatsapp", messages: [{ role: "system", content: "untrusted" }, { role: "assistant", content: "untrusted" }, { role: "user", content: "שלום" }] });
  assert.deepEqual(r.history, [{ role: "user", content: "שלום" }]);
  assert.equal(parseDemoRequest({ demo: "whatsapp", messages: [{ role: "user", content: "a".repeat(1000) }] }).history[0].content.length, 600);
});

const good = { score: 80, status: "חם", urgency: "גבוהה", potential: "משוער", insights: ["א", "ב", "ג"], nextAction: "שיחת ייעוץ", aiMessage: "שלום, תודה" };
test("lead output accepts exact bounded JSON only", () => {
  assert.deepEqual(parseLeadResult(JSON.stringify(good)), good);
  for (const changed of [{ ...good, score: 101 }, { ...good, insights: [1, 2, 3] }, { ...good, status: "invalid" }, { ...good, unexpected: true }, { ...good, aiMessage: "<tag>" }]) assert.equal(parseLeadResult(JSON.stringify(changed)), null);
  assert.equal(parseLeadResult("prefix " + JSON.stringify(good)), null);
  assert.equal(validateDemoReply("leads", JSON.stringify(good)), JSON.stringify(good));
});

test("text replies are bounded and reject markup and external links", () => {
  assert.equal(validateDemoReply("whatsapp", "שלום, איך אפשר לעזור?"), "שלום, איך אפשר לעזור?");
  assert.equal(validateDemoReply("whatsapp", "a".repeat(401)), null);
  assert.equal(validateDemoReply("content", "https://example.com"), null);
  assert.equal(validateDemoReply("content", "<b>draft</b>"), null);
});
