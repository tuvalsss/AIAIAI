import { useSyncExternalStore } from "react";
import { chunkText, contentDraft, leadAnalysis, whatsappReply, type ChatMsg, type DemoKind } from "@/lib/demo-engine";

/** What the browser sends to /api/chat. The server picks the prompt; the client only picks the demo. */
export type DemoPayload = {
  demo: DemoKind;
  messages?: ChatMsg[];
  input?: string;
  contentType?: string;
  business?: string;
  seed?: number;
};

function localAnswer(payload: DemoPayload): string {
  switch (payload.demo) {
    case "leads":
      return JSON.stringify(leadAnalysis(payload.input ?? ""));
    case "content":
      return contentDraft(payload.contentType ?? "whatsapp", payload.business ?? "", payload.seed ?? 0);
    default:
      return whatsappReply(payload.messages ?? []);
  }
}

async function typeOut(text: string, onChunk: (t: string) => void) {
  await new Promise((r) => setTimeout(r, 700));
  for (const c of chunkText(text)) {
    onChunk(c);
    await new Promise((r) => setTimeout(r, 25));
  }
}

export type ChatOutcome = { ok: true } | { ok: false; notice: string };

function limitNotice(reason: string): string {
  const lang = document.documentElement.lang;
  const visitor = reason === "visitor";
  if (lang === "ru") return visitor ? "Достигнут дневной лимит: 10 запросов. Попробуйте завтра." : "Демо временно ограничено. Попробуйте позже.";
  if (lang === "fr") return visitor ? "Limite quotidienne atteinte : 10 demandes. Réessayez demain." : "Démo temporairement limitée. Réessayez plus tard.";
  if (lang === "es") return visitor ? "Límite diario alcanzado: 10 solicitudes. Vuelve mañana." : "Demo limitada temporalmente. Inténtalo más tarde.";
  return visitor ? "הגעת למכסה היומית של 10 שימושים ב-AI. אפשר לנסות שוב מחר או ליצור איתנו קשר." : "הדמו מוגבל כרגע. אפשר לנסות שוב מאוחר יותר או ליצור איתנו קשר.";
}

/** A quota response is shown explicitly; never hide it with a fake AI reply. */
export async function streamChat(payload: DemoPayload, onChunk: (text: string) => void): Promise<ChatOutcome> {
  let received = false;
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, language: document.documentElement.lang }),
    });
    if (res.status === 429) {
      let reason = "site";
      try { reason = (await res.json()).reason || reason; } catch { /* keep generic notice */ }
      return { ok: false, notice: limitNotice(reason) };
    }
    if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const text = decoder.decode(value, { stream: true });
      if (text) {
        received = true;
        onChunk(text);
      }
    }
  } catch {
    // Network or server failure: fall through to the local engine below.
  }
  if (!received) {
    const text = localAnswer(payload);
    if (payload.demo === "leads") onChunk(text);
    else await typeOut(text, onChunk);
  }
  return { ok: true };
}

export const hhmm = (d = new Date()) => d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", hour12: false });

const noop = () => () => {};
/** True only in the browser after hydration, so times never differ between server and client HTML. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

const subscribeClock = (cb: () => void) => {
  const id = setInterval(cb, 10_000);
  return () => clearInterval(id);
};
/** The current time (HH:MM), kept fresh; empty on the server. */
export const useClock = () => useSyncExternalStore(subscribeClock, () => hhmm(), () => "");

