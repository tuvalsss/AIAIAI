import type { ChatMsg, DemoKind, LeadResult } from "./demo-engine";

export const CONTENT_TYPES = ["whatsapp", "followup", "review", "offer"] as const;
export type ContentType = typeof CONTENT_TYPES[number];
export type DemoRequest = { demo: DemoKind; language: "he" | "ru" | "fr" | "es"; history: ChatMsg[]; input: string; business: string; contentType: ContentType; seed: number };

const safeString = (value: unknown, limit: number) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, limit) : "";
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);

export function parseDemoRequest(value: unknown): DemoRequest | null {
  if (!record(value) || (value.demo !== "whatsapp" && value.demo !== "leads" && value.demo !== "content")) return null;
  const history: ChatMsg[] = [];
  // The browser is not trusted as a source of assistant or system instructions.
  // Preserve recent user questions only; never forward a client-supplied assistant turn.
  if (Array.isArray(value.messages)) {
    for (const entry of value.messages.slice(-12)) {
      if (!record(entry) || entry.role !== "user") continue;
      const content = safeString(entry.content, 600);
      if (content) history.push({ role: "user", content });
    }
  }
  const input = safeString(value.input, 1000);
  const business = safeString(value.business, 60).replace(/[\r\n]/g, " ").trim();
  const language = value.language === "ru" || value.language === "fr" || value.language === "es" ? value.language : "he";
  const contentType = CONTENT_TYPES.find((kind) => kind === value.contentType) ?? "whatsapp";
  const seed = typeof value.seed === "number" && Number.isFinite(value.seed) ? Math.min(50, Math.max(0, Math.floor(value.seed))) : 0;
  if ((value.demo === "whatsapp" && history.length === 0) || (value.demo === "leads" && !input) || (value.demo === "content" && !business)) return null;
  return { demo: value.demo, language, history: history.slice(-5), input, business, contentType, seed };
}

/** Plain text only; no markup, control characters, or externally generated URLs. */
function validText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value) && !/(?:https?:\/\/|www\.)/i.test(value);
}

export function parseLeadResult(raw: string): LeadResult | null {
  if (raw.length > 2000) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!record(value) || Object.keys(value).sort().join(",") !== "aiMessage,insights,nextAction,potential,score,status,urgency") return null;
    const { score, status, urgency, potential, insights, nextAction, aiMessage } = value;
    if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 100 || (status !== "חם" && status !== "פושר" && status !== "קר") || (urgency !== "גבוהה" && urgency !== "בינונית" && urgency !== "נמוכה") || !validText(potential, 70) || !Array.isArray(insights) || insights.length !== 3 || !insights.every((s) => validText(s, 100)) || !validText(nextAction, 180) || !validText(aiMessage, 300)) return null;
    // Return explicitly selected fields; do not spread or trust unknown values.
    return { score, status, urgency, potential, insights: insights as string[], nextAction, aiMessage };
  } catch { return null; }
}

export function validateDemoReply(demo: DemoKind, raw: string): string | null {
  const text = raw.trim();
  if (demo === "leads") {
    const parsed = parseLeadResult(text);
    return parsed ? JSON.stringify(parsed) : null;
  }
  return validText(text, demo === "whatsapp" ? 400 : 650) ? text : null;
}
