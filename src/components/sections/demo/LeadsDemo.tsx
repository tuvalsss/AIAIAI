"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight, Bell, Brain, CalendarPlus, Check, CheckCircle2, Clock, Flame, Globe, Inbox,
  Loader2, MessageCircle, PenLine, Phone, Search, Send, Snowflake, Sparkles, ThermometerSun, UserPlus,
} from "lucide-react";
import { detectIndustry, leadAnalysis, type LeadResult } from "@/lib/demo-engine";
import { trackDemo } from "@/lib/analytics";
import { parseLeadResult } from "@/lib/demo-validation";
import { streamChat } from "./stream";

/**
 * Lead scoring, drawn as a CRM: an inbox of new inquiries, the AI working through
 * one, then the lead record with its score, fields, next step and a ready reply.
 * The leads are sample data; the analysis is live (or the local engine).
 */

type Source = "whatsapp" | "form" | "facebook" | "phone";
type Lead = { id: string; name: string; biz: string; initials: string; tone: string; source: Source; ago: string; text: string };

const LEADS: Lead[] = [
  {
    id: "l1", name: "יוסי אברהם", biz: "מסעדת הגפן", initials: "יא", tone: "bg-orange-500", source: "whatsapp", ago: "לפני 2 דק׳",
    text: "היי, יש לי מסעדה עם 15 שולחנות. בערבים אין מי שיענה לטלפון ואנחנו מפסידים הזמנות. אני מחפש בוט וואטסאפ שיקבל הזמנות שולחן, אפשר?",
  },
  {
    id: "l2", name: "ד״ר מיכל לוי", biz: "קליניקה לרפואת עור", initials: "מל", tone: "bg-pink-500", source: "form", ago: "לפני 14 דק׳",
    text: "אנחנו קליניקה פרטית עם 3 מטפלות וכ-80 תורים בשבוע. המזכירה מבזבזת 3 שעות ביום על תיאום תורים בטלפון. צריכה אוטומציה שמחוברת ליומן.",
  },
  {
    id: "l3", name: "שירן דהן", biz: "חנות אופנה אונליין", initials: "שד", tone: "bg-violet-500", source: "facebook", ago: "לפני שעה",
    text: "יש לנו 500 הזמנות בחודש ו-60% מהפניות הן ׳איפה המשלוח שלי׳. צוות השירות עייף. מעוניינת בבוט שמחובר למערכת ההזמנות.",
  },
  {
    id: "l4", name: "עו״ד אלון שגיא", biz: "משרד עורכי דין", initials: "אש", tone: "bg-sky-600", source: "phone", ago: "לפני 3 שעות",
    text: "משרד של 4 עורכי דין. אנחנו מאבדים לידים כי לא מחזירים שיחות מהר מספיק. רוצה מערכת שתסנן ותתעדף פניות ותקבע פגישות ייעוץ.",
  },
  {
    id: "l5", name: "אבי מזרחי", biz: "תיווך נדל״ן", initials: "אמ", tone: "bg-emerald-600", source: "form", ago: "אתמול",
    text: "סוכן נדל״ן עצמאי, 30 נכסים פעילים. מקבל עשרות פניות בשבוע ולא מספיק לענות לכולם. צריך משהו שינהל פניות ויקבע סיורים.",
  },
];

const SOURCE: Record<Source, { label: string; icon: typeof Phone; cls: string }> = {
  whatsapp: { label: "WhatsApp", icon: MessageCircle, cls: "text-green-300 bg-green-500/10 border-green-500/25" },
  form: { label: "טופס באתר", icon: Globe, cls: "text-sky-300 bg-sky-500/10 border-sky-500/25" },
  facebook: { label: "Facebook", icon: MessageCircle, cls: "text-blue-300 bg-blue-500/10 border-blue-500/25" },
  phone: { label: "שיחה שלא נענתה", icon: Phone, cls: "text-amber-300 bg-amber-500/10 border-amber-500/25" },
};

const STEPS = ["קורא את הפנייה", "מזהה תחום וצורך", "מעריך פוטנציאל עסקי", "בודק דחיפות וכוונת רכישה", "מחשב ציון ומכין המלצה"];

function SourceChip({ source }: { source: Source }) {
  const s = SOURCE[source];
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${s.cls}`}>
      <s.icon className="w-3 h-3" />
      {s.label}
    </span>
  );
}

function Avatar({ lead, size = "w-9 h-9 text-xs" }: { lead: Lead; size?: string }) {
  return <span className={`${size} ${lead.tone} rounded-full flex items-center justify-center font-bold text-white flex-shrink-0`}>{lead.initials}</span>;
}

/** Resolves no sooner than `ms`, so the "AI is working" steps get to play out. */
async function atLeast<T>(p: Promise<T>, ms: number): Promise<T> {
  const [v] = await Promise.all([p, new Promise((r) => setTimeout(r, ms))]);
  return v;
}

async function analyse(text: string): Promise<{ result: LeadResult; notice?: never } | { result?: never; notice: string }> {
  let raw = "";
  const outcome = await streamChat({ demo: "leads", input: text }, (c) => { raw += c; });
  if (!outcome.ok) return { notice: outcome.notice };
  return { result: parseLeadResult(raw) ?? leadAnalysis(text) };
}

export default function LeadsDemo() {
  const [lead, setLead] = useState<Lead | null>(null);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<LeadResult | null>(null);
  const [notice, setNotice] = useState("");
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState<"" | "message" | "call" | "assign">("");
  const [done, setDone] = useState<Set<string>>(() => new Set());
  // Each analysis gets a number, so a late answer for a lead the visitor left is ignored.
  const runRef = useRef(0);

  // Walk the "AI is working" steps while the analysis runs.
  useEffect(() => {
    if (!lead || result || notice) return;
    if (step >= STEPS.length - 1) return;
    const t = setTimeout(() => setStep((s) => s + 1), 420);
    return () => clearTimeout(t);
  }, [lead, result, step, notice]);

  const open = async (l: Lead) => {
    const run = ++runRef.current;
    setLead(l);
    setResult(null);
    setNotice("");
    setStep(0);
    setSent("");
    setComposing(false);
    trackDemo("leads");
    const r = await atLeast(analyse(l.text), 2300);
    if (run !== runRef.current) return;
    if (r.notice) { setNotice(r.notice); return; }
    if (r.result) { setResult(r.result); setDone((d) => new Set(d).add(l.id)); }
  };

  const custom = () => {
    const text = draft.trim();
    if (text.length < 10) return;
    open({ id: `custom-${runRef.current + 1}`, name: "פנייה חדשה", biz: "הוזן ידנית", initials: "חד", tone: "bg-slate-500", source: "form", ago: "עכשיו", text });
  };

  const back = () => {
    runRef.current++;
    setLead(null);
    setResult(null);
    setNotice("");
  };

  return (
    <div className="h-full flex flex-col text-slate-200" dir="rtl">
      {/* App bar */}
      <div className="flex items-center gap-3 px-4 h-12 border-b border-white/[0.07] bg-[#0b1020] flex-shrink-0">
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-white">
          <span className="w-6 h-6 rounded-md bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5 text-white" />
          </span>
          3AI CRM
        </span>
        <span className="text-[12px] text-slate-500 truncate">לידים / {lead ? lead.name : "פניות חדשות"}</span>
        <span className="mr-auto flex items-center gap-2 text-slate-400">
          <Search className="w-4 h-4" aria-hidden="true" />
          <span className="relative" aria-hidden="true">
            <Bell className="w-4 h-4" />
            <span className="absolute -top-0.5 -left-0.5 w-1.5 h-1.5 rounded-full bg-red-500" />
          </span>
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        {/* ── Inbox ── */}
        {!lead && (
          <div className="p-3">
            <div className="flex items-center justify-between px-1 mb-2">
              <div className="flex items-center gap-2">
                <Inbox className="w-4 h-4 text-cyan-300" />
                <span className="text-sm font-bold text-white">פניות חדשות</span>
                <span className="text-[10px] rounded-full bg-cyan-500/15 text-cyan-300 px-1.5 py-0.5 font-bold">{LEADS.filter((l) => !done.has(l.id)).length}</span>
              </div>
              <span className="text-[11px] text-slate-500">לחץ על פנייה לניתוח AI</span>
            </div>
            <ul className="rounded-xl border border-white/[0.07] divide-y divide-white/[0.06] overflow-hidden bg-white/[0.02]">
              {LEADS.map((l) => (
                <li key={l.id}>
                  <button onClick={() => open(l)} className="w-full text-right flex gap-3 p-3 hover:bg-white/[0.04] transition-colors">
                    <Avatar lead={l} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-white truncate">{l.name}</span>
                        <span className="text-[11px] text-slate-500 truncate">· {l.biz}</span>
                        <span className="mr-auto text-[10px] text-slate-500 flex-shrink-0">{l.ago}</span>
                      </div>
                      <p className="text-[12px] text-slate-400 truncate mt-0.5">{l.text}</p>
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <SourceChip source={l.source} />
                        {done.has(l.id) ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-green-300"><Check className="w-3 h-3" /> נותח</span>
                        ) : (
                          <span className="text-[10px] text-slate-500">ממתין לניתוח</span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {/* Own inquiry */}
            {composing ? (
              <div className="mt-3 rounded-xl border border-cyan-500/30 bg-cyan-500/[0.04] p-3">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={3}
                  maxLength={600}
                  autoFocus
                  placeholder="הדבק פנייה של לקוח, למשל: ׳יש לי מכון כושר עם 200 מנויים, רוצה שהבוט יקבע אימוני ניסיון׳"
                  className="w-full bg-transparent text-[13px] text-white placeholder:text-slate-500 resize-none outline-none"
                />
                <div className="flex justify-end gap-2 mt-1">
                  <button onClick={() => setComposing(false)} className="text-[12px] text-slate-400 hover:text-white px-3 py-1.5">ביטול</button>
                  <button
                    onClick={custom}
                    disabled={draft.trim().length < 10}
                    className="text-[12px] font-bold rounded-lg bg-cyan-500 text-[#030712] px-3 py-1.5 disabled:opacity-40 flex items-center gap-1"
                  >
                    <Brain className="w-3.5 h-3.5" /> נתח
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setComposing(true)}
                className="mt-3 w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 py-2.5 text-[12px] text-slate-400 hover:text-white hover:border-white/30 transition-colors"
              >
                <PenLine className="w-3.5 h-3.5" /> נסה עם פנייה משלך
              </button>
            )}
            <p className="text-[10px] text-slate-600 text-center mt-2">הפניות לדוגמה. הניתוח נעשה בזמן אמת.</p>
          </div>
        )}

        {/* ── Lead record ── */}
        {lead && (
          <div className="p-3 space-y-3">
            <button onClick={back} className="flex items-center gap-1 text-[12px] text-slate-400 hover:text-white">
              <ArrowRight className="w-3.5 h-3.5" /> כל הפניות
            </button>

            <div className="flex items-center gap-3">
              <Avatar lead={lead} size="w-11 h-11 text-sm" />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-bold text-white truncate">{lead.name}</div>
                <div className="text-[12px] text-slate-400 truncate">{lead.biz}</div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <SourceChip source={lead.source} />
                <span className="text-[10px] text-slate-500 flex items-center gap-1"><Clock className="w-3 h-3" />{lead.ago}</span>
              </div>
            </div>

            {/* The inquiry */}
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3">
              <div className="text-[10px] text-slate-500 mb-1">הפנייה</div>
              <p className="text-[13px] text-slate-200 leading-relaxed">״{lead.text}״</p>
            </div>

            {notice ? <p role="status" className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-200">{notice}</p> : !result ? (
              <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/[0.04] p-3">
                <div className="flex items-center gap-2 mb-2.5">
                  <Brain className="w-4 h-4 text-cyan-300" />
                  <span className="text-[13px] font-bold text-white">AI מנתח את הליד…</span>
                </div>
                <ol className="space-y-2">
                  {STEPS.map((s, i) => (
                    <li key={s} className={`flex items-center gap-2 text-[12px] transition-opacity ${i > step ? "opacity-35" : ""}`}>
                      {i < step ? (
                        <CheckCircle2 className="w-4 h-4 text-green-400" />
                      ) : i === step ? (
                        <Loader2 className="w-4 h-4 text-cyan-300 animate-spin" />
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-white/20" />
                      )}
                      <span className={i <= step ? "text-slate-200" : "text-slate-500"}>{s}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : (
              <Record lead={lead} r={result} sent={sent} setSent={setSent} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Record({ lead, r, sent, setSent }: { lead: Lead; r: LeadResult; sent: string; setSent: (s: "" | "message" | "call" | "assign") => void }) {
  const ind = detectIndustry(lead.text);
  const hot = r.score >= 80;
  const warm = r.score >= 60 && !hot;
  const tone = hot
    ? { ring: "#22c55e", text: "text-green-300", pill: "bg-green-500/15 text-green-300 border-green-500/30", icon: Flame, label: "ליד חם" }
    : warm
      ? { ring: "#eab308", text: "text-yellow-300", pill: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30", icon: ThermometerSun, label: "ליד פושר" }
      : { ring: "#60a5fa", text: "text-sky-300", pill: "bg-sky-500/15 text-sky-300 border-sky-500/30", icon: Snowflake, label: "ליד קר" };
  const C = 2 * Math.PI * 30;

  return (
    <div className="space-y-3 animate-[fadeUp_.3s_ease-out]">
      {/* Score */}
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 flex items-center gap-4">
        <div className="relative w-[76px] h-[76px] flex-shrink-0">
          <svg viewBox="0 0 76 76" className="w-full h-full -rotate-90">
            <circle cx="38" cy="38" r="30" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="7" />
            <circle
              cx="38" cy="38" r="30" fill="none" stroke={tone.ring} strokeWidth="7" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - r.score / 100)}
              className="transition-[stroke-dashoffset] duration-1000"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-black leading-none ${tone.text}`}>{r.score}</span>
            <span className="text-[9px] text-slate-500 mt-0.5">מתוך 100</span>
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[12px] font-bold ${tone.pill}`}>
            <tone.icon className="w-3.5 h-3.5" /> {tone.label}
          </span>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <dt className="text-slate-500">דחיפות</dt>
            <dd className="text-white font-semibold">{r.urgency}</dd>
            <dt className="text-slate-500">פוטנציאל</dt>
            <dd className="text-white font-semibold" dir="ltr">{r.potential.replace("/חודש", "")}<span className="text-slate-500 font-normal"> /חודש</span></dd>
            <dt className="text-slate-500">תחום</dt>
            <dd className="text-white font-semibold">{ind.emoji} {ind.label}</dd>
            <dt className="text-slate-500">שלב</dt>
            <dd className="text-white font-semibold">{hot ? "מוכן לשיחה" : warm ? "דורש בירור" : "לטיפוח"}</dd>
          </dl>
        </div>
      </div>

      {/* Why */}
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
        <div className="text-[12px] font-bold text-white mb-2">למה הציון הזה</div>
        <ul className="space-y-1.5">
          {r.insights.map((x) => (
            <li key={x} className="flex items-start gap-2 text-[12px] text-slate-300">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300 mt-0.5 flex-shrink-0" />
              {x}
            </li>
          ))}
        </ul>
      </div>

      {/* Next step */}
      <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.05] p-3">
        <div className="text-[12px] font-bold text-white mb-1">הצעד הבא המומלץ</div>
        <p className="text-[12px] text-amber-100/90 leading-relaxed">{r.nextAction}</p>
      </div>

      {/* Ready reply */}
      <div className="rounded-xl border border-white/[0.08] overflow-hidden">
        <div className="flex items-center gap-2 px-3 py-2 bg-white/[0.03] border-b border-white/[0.06]">
          <MessageCircle className="w-3.5 h-3.5 text-green-300" />
          <span className="text-[12px] font-bold text-white">תשובה מוכנה ב-WhatsApp</span>
        </div>
        <div className="p-3 bg-[#0b141a]">
          <div className="mr-auto max-w-[90%] w-fit rounded-[14px] rounded-bl-[4px] bg-[#005c4b] px-2.5 pt-1.5 pb-1 text-[13px] text-[#e9edef] leading-snug">
            <p className="whitespace-pre-wrap">{r.aiMessage}</p>
            <div className="text-[10px] text-white/60 text-left mt-0.5">{sent === "message" ? "✓✓ נשלח" : "טיוטה"}</div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-3 gap-2">
        <button onClick={() => setSent("message")} className="flex items-center justify-center gap-1.5 rounded-lg bg-[#25d366] text-[#052e16] text-[12px] font-bold py-2">
          <Send className="w-3.5 h-3.5" /> שלח
        </button>
        <button onClick={() => setSent("call")} className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 text-[12px] text-white py-2 hover:bg-white/5">
          <CalendarPlus className="w-3.5 h-3.5" /> קבע שיחה
        </button>
        <button onClick={() => setSent("assign")} className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 text-[12px] text-white py-2 hover:bg-white/5">
          <UserPlus className="w-3.5 h-3.5" /> לנציג
        </button>
      </div>
      {sent && (
        <p className="text-[11px] text-center text-green-300 animate-[fadeUp_.2s_ease-out]" role="status">
          {sent === "message" && "בפרויקט אמיתי ההודעה יוצאת מה-WhatsApp Business של העסק ✓"}
          {sent === "call" && "בפרויקט אמיתי נשלח זימון ליומן שלך ושל הלקוח ✓"}
          {sent === "assign" && "בפרויקט אמיתי הליד עובר לנציג עם כל ההקשר ✓"}
        </p>
      )}

      {/* Activity */}
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
        <div className="text-[12px] font-bold text-white mb-2">פעילות</div>
        <ol className="relative border-r border-white/10 pr-3 space-y-2 text-[11px]">
          <li className="relative"><span className="absolute -right-[17px] top-1 w-2 h-2 rounded-full bg-slate-500" /><span className="text-slate-300">ליד נוצר מ{SOURCE[lead.source].label}</span> <span className="text-slate-500">· {lead.ago}</span></li>
          <li className="relative"><span className="absolute -right-[17px] top-1 w-2 h-2 rounded-full bg-cyan-400" /><span className="text-slate-300">AI ניתח ונתן ציון {r.score}</span> <span className="text-slate-500">· עכשיו</span></li>
          {sent && (
            <li className="relative"><span className="absolute -right-[17px] top-1 w-2 h-2 rounded-full bg-green-400" /><span className="text-slate-300">{sent === "message" ? "נשלחה הודעת WhatsApp" : sent === "call" ? "נקבעה שיחת אפיון" : "הועבר לנציג"}</span> <span className="text-slate-500">· עכשיו</span></li>
          )}
        </ol>
      </div>
    </div>
  );
}

