"use client";

import { useMemo, useState } from "react";
import { CheckCircle, Loader2, Send } from "lucide-react";
import { trackLead } from "@/lib/analytics";
import { getVisitContext } from "@/lib/visit-context";

// Conservative shares of the work that a bot / automation typically takes over.
const INQUIRY_SHARE = 0.6;
const ADMIN_SHARE = 0.5;
const MISSED_RECOVERY = 0.5;
const WORKDAYS = 22;
const WEEKS = 4.33;

type Inputs = {
  inquiries: number;
  minutes: number;
  admin: number;
  hourly: number;
  missed: number;
  deal: number;
  close: number;
};

const FIELDS: { key: keyof Inputs; label: string; hint: string; min: number; max: number; step: number; unit: string }[] = [
  { key: "inquiries", label: "פניות ביום", hint: "וואטסאפ, טלפון, מייל וטפסים", min: 0, max: 300, step: 1, unit: "" },
  { key: "minutes", label: "דקות לטיפול בפנייה", hint: "מענה, בירור, תיאום", min: 1, max: 30, step: 1, unit: "דק׳" },
  { key: "admin", label: "שעות עבודה ידנית בשבוע", hint: "הקלדה, העתקה בין מערכות, דוחות, תזכורות", min: 0, max: 60, step: 1, unit: "שע׳" },
  { key: "hourly", label: "עלות שעת עבודה", hint: "שלך או של עובד", min: 30, max: 400, step: 5, unit: "₪" },
  { key: "missed", label: "פניות שלא נענות בשבוע", hint: "שיחות שלא נענו, הודעות שנענו מאוחר מדי", min: 0, max: 150, step: 1, unit: "" },
  { key: "deal", label: "שווי ממוצע של לקוח", hint: "עסקה או ביקור ממוצע", min: 50, max: 20000, step: 50, unit: "₪" },
  { key: "close", label: "אחוז פניות שהופכות ללקוחות", hint: "", min: 1, max: 80, step: 1, unit: "%" },
];

const nf = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 0 });

export default function SavingsCalculator() {
  const [v, setV] = useState<Inputs>({ inquiries: 30, minutes: 4, admin: 8, hourly: 80, missed: 10, deal: 400, close: 20 });

  const r = useMemo(() => {
    const inquiryHours = ((v.inquiries * v.minutes * WORKDAYS) / 60) * INQUIRY_SHARE;
    const adminHours = v.admin * WEEKS * ADMIN_SHARE;
    const hours = inquiryHours + adminHours;
    const saved = hours * v.hourly;
    const recovered = v.missed * WEEKS * MISSED_RECOVERY * (v.close / 100);
    const revenue = recovered * v.deal;
    return { hours, saved, recovered, revenue, total: saved + revenue };
  }, [v]);

  return (
    <div className="grid lg:grid-cols-5 gap-6">
      <div className="lg:col-span-3 glass rounded-2xl border border-white/10 p-6 space-y-6">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <div className="flex justify-between items-baseline gap-3 mb-2">
              <label htmlFor={`calc-${f.key}`} className="font-bold text-white">
                {f.label}
                {f.hint && <span className="block text-xs font-normal text-slate-500">{f.hint}</span>}
              </label>
              <div className="flex items-center gap-1 shrink-0">
                <input
                  type="number"
                  inputMode="numeric"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={v[f.key]}
                  onChange={(e) => setV({ ...v, [f.key]: Math.max(0, Number(e.target.value) || 0) })}
                  aria-label={f.label}
                  className="w-24 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-white text-left tabular-nums focus:outline-none focus:border-cyan-500/50"
                  dir="ltr"
                />
                {f.unit && <span className="text-sm text-slate-400 w-6">{f.unit}</span>}
              </div>
            </div>
            <input
              id={`calc-${f.key}`}
              type="range"
              min={f.min}
              max={f.max}
              step={f.step}
              value={Math.min(v[f.key], f.max)}
              onChange={(e) => setV({ ...v, [f.key]: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
        ))}
      </div>

      <div className="lg:col-span-2 space-y-4 lg:sticky lg:top-24 self-start">
        <div className="glass rounded-2xl border border-cyan-500/30 p-6" aria-live="polite">
          <div className="text-sm text-slate-400 mb-1">שווי חודשי משוער</div>
          <div className="text-4xl md:text-5xl font-black text-white tabular-nums mb-5">₪{nf.format(r.total)}</div>
          <dl className="space-y-3 text-sm">
            <Row label="שעות עבודה שמתפנות בחודש" value={`${nf.format(r.hours)} שעות`} />
            <Row label="שווי הזמן שמתפנה" value={`₪${nf.format(r.saved)}`} />
            <Row label="לקוחות נוספים מפניות שהיום הולכות לאיבוד" value={`${nf.format(r.recovered)} בחודש`} />
            <Row label="הכנסה נוספת משוערת" value={`₪${nf.format(r.revenue)}`} />
          </dl>
          <p className="mt-5 text-xs text-slate-500 leading-relaxed">
            הערכה בלבד, לפי הנחות שמרניות: אוטומציה מטפלת ב-60% מזמן המענה לפניות וב-50% מהעבודה הידנית, ומצילה חצי מהפניות שהיום לא נענות. המספרים האמיתיים
            משתנים מעסק לעסק.
          </p>
        </div>
        <ReportForm inputs={v} result={r} />
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-white/5 pb-2">
      <dt className="text-slate-400">{label}</dt>
      <dd className="font-bold text-white tabular-nums shrink-0">{value}</dd>
    </div>
  );
}

function ReportForm({ inputs, result }: { inputs: Inputs; result: { hours: number; saved: number; revenue: number; total: number } }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    const message = [
      `מחשבון חיסכון: שווי חודשי משוער ₪${nf.format(result.total)}`,
      `${nf.format(result.hours)} שעות בחודש, הכנסה נוספת ₪${nf.format(result.revenue)}`,
      `נתונים: ${inputs.inquiries} פניות ביום, ${inputs.minutes} דק׳ לפנייה, ${inputs.admin} שע׳ ידניות בשבוע, ₪${inputs.hourly} לשעה, ${inputs.missed} פניות שלא נענות בשבוע, לקוח ₪${inputs.deal}, המרה ${inputs.close}%`,
    ].join("\n");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, business: "", message, website, source: "savings-calculator", ctx: getVisitContext() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (!res.ok || !data.ok) throw new Error();
      setStatus("sent");
      trackLead("calculator");
    } catch {
      setStatus("error");
    }
  };

  if (status === "sent")
    return (
      <div className="glass rounded-2xl border border-green-500/30 p-6 text-center">
        <CheckCircle className="w-8 h-8 text-green-400 mx-auto mb-2" />
        <p className="font-bold text-white">קיבלנו! נחזור אליך עם תוכנית מפורטת.</p>
      </div>
    );

  return (
    <form onSubmit={submit} className="glass rounded-2xl border border-white/10 p-6 space-y-3" noValidate>
      <p className="font-bold text-white">רוצה תוכנית מפורטת לעסק שלך?</p>
      <p className="text-sm text-slate-400">נבנה לך רשימה של מה כדאי לאטמט קודם ומה זה יחסוך, בלי עלות.</p>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="שם"
        aria-label="שם"
        autoComplete="name"
        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
      />
      <input
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="טלפון"
        aria-label="טלפון"
        type="tel"
        autoComplete="tel"
        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
      />
      <div className="hidden" aria-hidden>
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {status === "error" && <p className="text-sm text-red-300" role="alert">בדוק שהשם והטלפון תקינים ונסה שוב.</p>}
      <button disabled={status === "sending"} className="w-full btn-primary py-3 flex items-center justify-center gap-2 disabled:opacity-60">
        {status === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        שלחו לי תוכנית
      </button>
    </form>
  );
}
