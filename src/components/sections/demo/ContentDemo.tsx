"use client";

import { useRef, useState } from "react";
import { Check, Copy, Loader2, Megaphone, PenLine, RefreshCw, Repeat, Send, Sparkles, Star, Tag } from "lucide-react";
import { trackDemo } from "@/lib/analytics";
import { hhmm, streamChat, useMounted } from "./stream";

/**
 * Content generator, drawn like a writing studio: pick the business and what to
 * write, then see the message the way the customer will get it on WhatsApp,
 * ready to copy, rewrite or send.
 */

const BUSINESSES = [
  { label: "מסעדה", emoji: "🍽️" },
  { label: "קליניקת יופי", emoji: "💅" },
  { label: "עורך דין", emoji: "⚖️" },
  { label: "חנות אונליין", emoji: "🛍️" },
  { label: "מכון כושר", emoji: "💪" },
  { label: "שיפוצניק", emoji: "🔨" },
];

const TYPES = [
  { id: "whatsapp", title: "הודעה לרשימת תפוצה", desc: "עדכון או הכרזה ללקוחות", icon: Megaphone, tone: "text-green-300" },
  { id: "followup", title: "פולואו-אפ לליד", desc: "למי שפנה ועוד לא סגר", icon: Repeat, tone: "text-cyan-300" },
  { id: "review", title: "בקשת ביקורת בגוגל", desc: "אחרי שירות מוצלח", icon: Star, tone: "text-yellow-300" },
  { id: "offer", title: "מבצע לזמן מוגבל", desc: "הטבה ותאריך תפוגה", icon: Tag, tone: "text-pink-300" },
] as const;

type TypeId = (typeof TYPES)[number]["id"];

/** Shows links in a message the way WhatsApp does. */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/\S+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <span key={i} className="text-[#53bdeb] underline underline-offset-2 break-all" dir="ltr">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export default function ContentDemo() {
  const mounted = useMounted();
  const [biz, setBiz] = useState("");
  const [type, setType] = useState<TypeId>("whatsapp");
  const [text, setText] = useState("");
  const [time, setTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"setup" | "result">("setup");
  const [copied, setCopied] = useState(false);
  const seedRef = useRef(0);

  const emoji = BUSINESSES.find((b) => b.label === biz)?.emoji ?? "🏢";
  const typeInfo = TYPES.find((t) => t.id === type)!;

  const generate = async () => {
    if (!biz.trim() || loading) return;
    setView("result");
    setLoading(true);
    setText("");
    setNotice("");
    setTime(hhmm());
    setCopied(false);
    trackDemo("content");
    const outcome = await streamChat({ demo: "content", contentType: type, business: biz.trim(), seed: seedRef.current++ }, (c) => setText((t) => t + c));
    if (!outcome.ok) setNotice(outcome.notice);
    setLoading(false);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: nothing to do.
    }
  };

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const readSec = Math.max(5, Math.round((words / 200) * 60));

  return (
    <div className="h-full flex flex-col text-slate-200" dir="rtl">
      {/* App bar */}
      <div className="flex items-center gap-3 px-4 h-12 border-b border-white/[0.07] bg-[#0b1020] flex-shrink-0">
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-white">
          <span className="w-6 h-6 rounded-md bg-gradient-to-br from-violet-500 to-pink-500 flex items-center justify-center">
            <PenLine className="w-3.5 h-3.5 text-white" />
          </span>
          3AI Studio
        </span>
        <span className="text-[12px] text-slate-500">יוצר תוכן לעסקים</span>
      </div>

      {view === "setup" ? (
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
          <div>
            <div className="text-[13px] font-bold text-white mb-2">1. לאיזה עסק?</div>
            <div className="flex flex-wrap gap-2">
              {BUSINESSES.map((b) => (
                <button
                  key={b.label}
                  onClick={() => setBiz(b.label)}
                  aria-pressed={biz === b.label}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
                    biz === b.label ? "border-violet-400/70 bg-violet-500/15 text-white" : "border-white/15 bg-white/[0.03] text-slate-300 hover:border-white/25"
                  }`}
                >
                  <span aria-hidden="true">{b.emoji}</span>
                  {b.label}
                </button>
              ))}
              <input
                value={BUSINESSES.some((b) => b.label === biz) ? "" : biz}
                onChange={(e) => setBiz(e.target.value)}
                placeholder="עסק אחר…"
                maxLength={40}
                aria-label="סוג עסק אחר"
                className="w-28 rounded-full border border-white/15 bg-white/[0.03] px-3 py-1.5 text-[13px] text-white placeholder:text-slate-500 outline-none focus:border-violet-400/70"
              />
            </div>
          </div>

          <div>
            <div className="text-[13px] font-bold text-white mb-2">2. מה לכתוב?</div>
            <div className="grid grid-cols-2 gap-2">
              {TYPES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setType(t.id)}
                  aria-pressed={type === t.id}
                  className={`text-right rounded-xl border p-3 transition-colors ${
                    type === t.id ? "border-violet-400/70 bg-violet-500/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"
                  }`}
                >
                  <t.icon className={`w-4 h-4 mb-1.5 ${t.tone}`} />
                  <div className="text-[13px] font-semibold text-white leading-tight">{t.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={generate}
            disabled={!biz.trim()}
            className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-[14px] font-bold text-white bg-gradient-to-l from-violet-600 to-pink-600 disabled:opacity-40 hover:brightness-110 transition"
          >
            <Sparkles className="w-4 h-4" />
            {biz.trim() ? "כתוב לי את ההודעה" : "בחר סוג עסק כדי להתחיל"}
          </button>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* What was asked */}
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/[0.06] flex-shrink-0">
            <span className="text-[12px] text-slate-300 truncate">
              {emoji} {biz} · {typeInfo.title}
            </span>
            <button onClick={() => setView("setup")} disabled={loading} className="mr-auto text-[12px] text-violet-300 hover:text-violet-200 disabled:opacity-40 flex items-center gap-1">
              <PenLine className="w-3.5 h-3.5" /> שינוי
            </button>
          </div>

          {/* Preview: the customer's WhatsApp */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            <div className="text-[11px] text-slate-500 mb-2">כך הלקוח יקבל את זה:</div>
            <div className="rounded-2xl overflow-hidden border border-white/[0.08]">
              <div className="flex items-center gap-2.5 px-3 py-2 bg-[#1f2c34]">
                <span className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-base" aria-hidden="true">{emoji}</span>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#e9edef] truncate">{biz}</div>
                  <div className="text-[10px] text-[#8696a0]">חשבון עסקי</div>
                </div>
              </div>
              <div className="p-3 min-h-[180px] bg-[#0b141a]">
                <div className="relative max-w-[92%] w-fit rounded-[14px] rounded-br-[4px] bg-[#202c33] px-2.5 pt-1.5 pb-1 text-[14px] leading-[1.4] text-[#e9edef]">
                  {notice ? <p role="status" className="text-amber-200 leading-relaxed">{notice}</p> : loading && !text ? (
                    <span className="flex gap-1 py-1.5 px-1" aria-label="כותב">
                      {[0, 1, 2].map((d) => (
                        <span key={d} className="w-2 h-2 rounded-full bg-[#8696a0] animate-bounce" style={{ animationDelay: `${d * 0.15}s` }} />
                      ))}
                    </span>
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap break-words">
                        <Linkified text={text} />
                        <span className="inline-block w-[40px]" aria-hidden="true" />
                      </p>
                      <span className="absolute bottom-1 left-2.5 text-[10px] text-[#8696a0]" dir="ltr">{mounted ? time : ""}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {text && !loading && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5 text-[11px] text-slate-500">
                <span>{words} מילים</span>
                <span>{text.length} תווים</span>
                <span>קריאה ~{readSec} שנ׳</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-3 gap-2 p-3 border-t border-white/[0.06] flex-shrink-0">
            <button
              onClick={copy}
              disabled={!text || loading}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 py-2 text-[12px] text-white hover:bg-white/5 disabled:opacity-40"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-green-300" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "הועתק" : "העתק"}
            </button>
            <button
              onClick={generate}
              disabled={loading}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 py-2 text-[12px] text-white hover:bg-white/5 disabled:opacity-40"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              גרסה אחרת
            </button>
            <a
              href={text && !loading ? `https://wa.me/?text=${encodeURIComponent(text)}` : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!text || loading}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[12px] font-bold bg-[#25d366] text-[#052e16] ${!text || loading ? "opacity-40 pointer-events-none" : "hover:brightness-110"}`}
            >
              <Send className="w-3.5 h-3.5" /> לוואטסאפ
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

