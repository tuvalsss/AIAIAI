"use client";

import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, CheckCircle, Clock, Loader2, Send, Sparkles, Wallet } from "lucide-react";
import Icon from "@/components/pages/Icon";
import { trackLead } from "@/lib/analytics";
import { getVisitContext } from "@/lib/visit-context";
import { MAX_INSTALLMENTS, RETAINER_MONTHS, matchBudget, ourPrice, pricing, pricingBySlug, type Offer, type PricedService, type Tier } from "@/lib/pricing-data";

const nf = new Intl.NumberFormat("he-IL");
const ils = (n: number) => `₪${nf.format(n)}`;

/** "₪X" for one-time, "₪X לחודש" for retainers, "₪X + ₪Y לחודש" when both. */
function priceLabel(tier: Tier): string {
  const once = ourPrice(tier.market);
  const monthly = tier.marketMonthly ? ourPrice(tier.marketMonthly, true) : 0;
  if (!once) return `${ils(monthly)} לחודש`;
  return monthly ? `${ils(once)} + ${ils(monthly)} לחודש` : ils(once);
}

export default function PricingTable() {
  const params = useSearchParams();
  const [slug, setSlug] = useState(() => {
    const s = params.get("s");
    return s && pricingBySlug[s] ? s : pricing[0].slug;
  });
  const [selected, setSelected] = useState<{ tier: Tier; service: string } | null>(null);
  const [matcherFor, setMatcherFor] = useState<Tier | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const service = pricingBySlug[slug];

  const openPanel = (fn: () => void) => {
    fn();
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const pick = (s: string) => {
    setSlug(s);
    setSelected(null);
    setMatcherFor(null);
  };

  return (
    <div className="space-y-8">
      {/* Service picker */}
      <div role="tablist" aria-label="בחר שירות" className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        {pricing.map((p) => (
          <button
            key={p.slug}
            role="tab"
            aria-selected={p.slug === slug}
            onClick={() => pick(p.slug)}
            className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
              p.slug === slug ? "bg-cyan-400 text-slate-950 border-cyan-400" : "border-white/10 text-slate-300 hover:border-cyan-500/40 hover:text-white"
            }`}
          >
            <Icon name={p.icon} className="w-4 h-4" />
            {p.short}
          </button>
        ))}
      </div>

      <h2 className="text-2xl md:text-3xl font-black text-white">{service.name}</h2>

      {/* Tiers */}
      <div className="grid md:grid-cols-3 gap-4">
        {service.tiers.map((t) => (
          <TierCard
            key={t.id}
            tier={t}
            onChoose={() => openPanel(() => { setMatcherFor(null); setSelected({ tier: t, service: service.slug }); })}
            onExpensive={() => openPanel(() => { setSelected(null); setMatcherFor(t); })}
          />
        ))}
      </div>

      <p className="text-xs text-slate-500">
        {service.billing === "monthly"
          ? `המחירים לפני מע״מ. תשלום חודשי קבוע, בלי דמי הקמה. התחייבות ל-${RETAINER_MONTHS} חודשים, ואחריה ממשיכים רק אם טוב לך. האחסון, האבטחה, הגיבויים והתחזוקה כלולים.`
          : `המחירים לפני מע״מ. אפשר לפרוס עד ${MAX_INSTALLMENTS} תשלומים בלי ריבית. המחיר הסופי נקבע אחרי שיחת אפיון קצרה, ולרוב הוא זה שכתוב כאן.`}
      </p>

      <div ref={panelRef} className="scroll-mt-24">
        {selected && (
          <LeadForm
            key={`sel-${selected.service}-${selected.tier.id}`}
            title={`${service.name}: ${selected.tier.name}`}
            summary={`חבילה: ${selected.tier.name} (${service.name}), ${priceLabel(selected.tier)}`}
            source="pricing-package"
            cta="שמרו לי את החבילה"
          />
        )}
        {matcherFor && <BudgetMatcher key={`m-${service.slug}-${matcherFor.id}`} service={service} from={matcherFor} />}
      </div>
    </div>
  );
}

function TierCard({ tier, onChoose, onExpensive }: { tier: Tier; onChoose: () => void; onExpensive: () => void }) {
  return (
    <div
      className={`relative flex flex-col rounded-2xl p-6 border ${
        tier.popular ? "border-cyan-400/60 bg-cyan-400/[0.06] shadow-[0_0_40px_-12px_rgba(34,211,238,0.5)]" : "border-white/10 bg-white/[0.03]"
      }`}
    >
      {tier.popular && (
        <span className="absolute -top-3 right-6 text-[11px] font-bold px-2.5 py-1 rounded-full bg-cyan-400 text-slate-950">הכי נבחר</span>
      )}
      <h3 className="text-lg font-black text-white">{tier.name}</h3>
      <p className="text-sm text-slate-400 mt-1 min-h-[2.5rem]">{tier.forWho}</p>
      {ourPrice(tier.market) === 0 ? (
        <div className="mt-4">
          <span className="text-3xl font-black text-white">{ils(ourPrice(tier.marketMonthly ?? 0, true))}</span>
          <span className="text-sm text-slate-400 mr-1"> לחודש</span>
          <p className="text-xs text-green-300 mt-1">בלי דמי הקמה · הכל כלול</p>
        </div>
      ) : (
        <div className="mt-4">
          <span className="text-3xl font-black text-white">{ils(ourPrice(tier.market))}</span>
          {tier.marketMonthly && <span className="text-sm text-slate-400 mr-1"> + {ils(ourPrice(tier.marketMonthly, true))} לחודש</span>}
          {ourPrice(tier.market) >= 3000 && (
            <p className="text-xs text-green-300 mt-1">
              או {MAX_INSTALLMENTS} תשלומים של {ils(Math.ceil(ourPrice(tier.market) / MAX_INSTALLMENTS / 10) * 10)}
            </p>
          )}
        </div>
      )}
      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
        <Clock className="w-3.5 h-3.5" /> {tier.timeline}
      </p>
      <ul className="mt-5 space-y-2 flex-1">
        {tier.includes.map((i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
            <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            {i}
          </li>
        ))}
      </ul>
      <button onClick={onChoose} className={`mt-6 w-full py-3 rounded-xl font-bold ${tier.popular ? "btn-primary" : "border border-white/15 text-white hover:bg-white/5"}`}>
        אני רוצה את זה
      </button>
      <button onClick={onExpensive} className="mt-2 w-full py-2 text-sm text-slate-400 hover:text-cyan-300 underline-offset-4 hover:underline">
        יקר לי? נתאים לך משהו
      </button>
    </div>
  );
}

function BudgetMatcher({ service, from }: { service: PricedService; from: Tier }) {
  const retainer = service.billing === "monthly";
  const hasMonthly = !retainer && service.tiers.some((t) => t.marketMonthly);
  const start = retainer
    ? Math.round((ourPrice(from.marketMonthly ?? 0, true) * 0.6) / 10) * 10
    : Math.round((ourPrice(from.market) * 0.6) / 100) * 100;
  const [budget, setBudget] = useState(String(start));
  const [monthly, setMonthly] = useState(hasMonthly && from.marketMonthly ? String(Math.round((ourPrice(from.marketMonthly, true) * 0.6) / 10) * 10) : "");
  const [why, setWhy] = useState("");

  const b = Number(budget.replace(/\D/g, "")) || 0;
  const m = monthly.trim() === "" ? undefined : Number(monthly.replace(/\D/g, "")) || 0;
  const offer = useMemo(() => matchBudget(service, b, hasMonthly ? m : undefined), [service, b, m, hasMonthly]);

  return (
    <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-b from-cyan-500/[0.07] to-transparent p-6 md:p-8 space-y-6">
      <div className="flex items-start gap-3">
        <Wallet className="w-6 h-6 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-xl font-black text-white">כמה נוח לך להשקיע?</h3>
          <p className="text-sm text-slate-400 mt-1">כתוב את התקציב שלך ונראה לך מיד מה הכי שווה לקחת בו. אין התחייבות.</p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm text-slate-300">{retainer ? "תקציב חודשי (₪)" : "תקציב חד-פעמי (₪)"}</span>
          <input
            inputMode="numeric"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-bold focus:outline-none focus:border-cyan-500/50"
            dir="ltr"
          />
        </label>
        {hasMonthly && (
          <label className="block">
            <span className="text-sm text-slate-300">תקציב חודשי (₪, לא חובה)</span>
            <input
              inputMode="numeric"
              value={monthly}
              onChange={(e) => setMonthly(e.target.value)}
              placeholder="לא משנה לי"
              className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-bold placeholder:text-slate-600 placeholder:font-normal placeholder:text-base focus:outline-none focus:border-cyan-500/50"
              dir="ltr"
            />
          </label>
        )}
      </div>

      <OfferView offer={offer} />

      <label className="block">
        <span className="text-sm text-slate-300">מה הכי חשוב לך שיהיה? (לא חובה)</span>
        <input
          value={why}
          onChange={(e) => setWhy(e.target.value)}
          placeholder="למשל: שיענה בטלפון בערב, שיקבע תורים לבד"
          className="mt-1 w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
        />
      </label>

      <LeadForm
        title="שלחו לי הצעה מדויקת בתקציב הזה"
        summary={[
          `התאמה לתקציב: ${service.name}`,
          `התחיל מחבילה: ${from.name} (${priceLabel(from)})`,
          `תקציב: ${ils(b)}${retainer ? " לחודש" : ""}${hasMonthly && m != null ? `, חודשי ${ils(m)}` : ""}`,
          `הצעה שהוצגה: ${describeOffer(offer)}`,
          why ? `חשוב לו: ${why}` : "",
        ]
          .filter(Boolean)
          .join("\n")}
        source="pricing-budget-match"
        cta="שלחו לי הצעה"
        compact
      />
    </div>
  );
}

function offerPrice(o: { price: number; monthly?: number }): string {
  if (!o.price) return `${ils(o.monthly ?? 0)} לחודש`;
  return `${ils(o.price)}${o.monthly ? ` + ${ils(o.monthly)}/חודש` : ""}`;
}

function describeOffer(o: Offer): string {
  switch (o.kind) {
    case "tier":
      return `${o.tier.name} ב-${offerPrice(o)}`;
    case "starter":
      return `${o.name} ב-${offerPrice(o)}`;
    case "installments":
      return `${o.tier.name} ב-${o.months} תשלומים של ${ils(o.perMonth)}`;
    default:
      return "הצעה מותאמת אישית";
  }
}

function OfferView({ offer }: { offer: Offer }) {
  if (offer.kind === "custom")
    return (
      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
        <p className="font-bold text-white">נבנה לך משהו בדיוק בתקציב הזה</p>
        <p className="text-sm text-slate-400 mt-1">
          אין חבילה מוכנה בסכום הזה, אבל כמעט תמיד יש פתרון: מתחילים מהחלק שהכי יחזיר לך כסף, ומוסיפים בהמשך. השאר פרטים ונחזור עם הצעה.
        </p>
      </div>
    );

  const title =
    offer.kind === "tier" ? offer.tier.name : offer.kind === "starter" ? offer.name : `${offer.tier.name} בתשלומים`;
  const includes = offer.kind === "starter" ? offer.includes : offer.tier.includes;

  return (
    <div className="rounded-xl border border-green-500/30 bg-green-500/[0.05] p-5">
      <p className="text-xs font-semibold text-green-300 flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5" /> הכי משתלם בשבילך
      </p>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-xl font-black text-white">{title}</span>
        {offer.kind === "installments" ? (
          <span className="text-lg font-bold text-white">
            {offer.months} תשלומים של {ils(offer.perMonth)}
            <span className="text-sm font-normal text-slate-400"> (סה״כ {ils(offer.price)})</span>
          </span>
        ) : offer.price ? (
          <span className="text-lg font-bold text-white">{ils(offer.price)}</span>
        ) : (
          <span className="text-lg font-bold text-white">
            {ils(offer.monthly ?? 0)} <span className="text-sm font-normal text-slate-400">לחודש, בלי דמי הקמה</span>
          </span>
        )}
        {offer.price > 0 && offer.monthly && <span className="text-sm text-slate-400">+ {ils(offer.monthly)} לחודש</span>}
      </div>
      <ul className="mt-3 grid sm:grid-cols-2 gap-1.5">
        {includes.map((i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
            <Check className="w-4 h-4 text-green-400 shrink-0 mt-0.5" />
            {i}
          </li>
        ))}
      </ul>
      {offer.kind === "starter" && <p className="text-sm text-slate-400 mt-3">{offer.note}</p>}
      {offer.kind === "tier" && offer.upgrades.length > 0 && (
        <p className="text-sm text-slate-400 mt-3">
          מה שלא נכנס עכשיו ({offer.upgrades.map((u) => u.name).join(", ")}) אפשר להוסיף בהמשך{offer.price ? ", ומה ששילמת נקזז מהשדרוג" : ", פשוט עוברים חבילה"}.
        </p>
      )}
      {offer.kind === "installments" && <p className="text-sm text-slate-400 mt-3">אותה חבילה מלאה, בלי ריבית, מחולקת לתשלומים חודשיים.</p>}
    </div>
  );
}

function LeadForm({ title, summary, source, cta, compact }: { title: string; summary: string; source: string; cta: string; compact?: boolean }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, business: "", message: summary, website, source, ctx: getVisitContext() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (!res.ok || !data.ok) throw new Error();
      setStatus("sent");
      trackLead(source);
    } catch {
      setStatus("error");
    }
  };

  if (status === "sent")
    return (
      <div className="rounded-2xl border border-green-500/30 bg-green-500/[0.05] p-6 text-center">
        <CheckCircle className="w-8 h-8 text-green-400 mx-auto mb-2" />
        <p className="font-bold text-white">קיבלנו! נחזור אליך היום עם הצעה מסודרת.</p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className={compact ? "space-y-3" : "rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-3"}>
      <p className="font-bold text-white">{title}</p>
      <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-3">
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
        <button disabled={status === "sending"} className="btn-primary px-6 py-3 flex items-center justify-center gap-2 disabled:opacity-60">
          {status === "sending" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {cta}
        </button>
      </div>
      <div className="hidden" aria-hidden>
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {status === "error" && <p className="text-sm text-red-300" role="alert">בדוק שהשם והטלפון תקינים ונסה שוב.</p>}
    </form>
  );
}
