"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CalendarClock, Check, CircleDollarSign, ExternalLink, FileText, FolderKanban, Loader2, LogOut, MessageCircle, RefreshCw } from "lucide-react";
import { fmtDay, money } from "@/lib/billing";
import type { PortalView } from "@/lib/portal-view";

const intlPhone = (p: string) => "972" + p.replace(/\D/g, "").replace(/^972/, "").replace(/^0/, "");

async function api<T>(url: string, init?: RequestInit): Promise<{ status: number; data: T }> {
  try {
    const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) }, cache: "no-store" });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as T };
  } catch {
    return { status: 0, data: {} as T };
  }
}

type DataRes = { ok?: boolean; view?: PortalView; error?: string };

export default function PortalApp() {
  const [state, setState] = useState<"loading" | "out" | "in">("loading");
  const [view, setView] = useState<PortalView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = useCallback(({ status, data }: { status: number; data: DataRes }) => {
    setBusy(false);
    if (status === 401) {
      setView(null);
      setState("out");
      return;
    }
    if (!data.ok || !data.view) {
      setError("לא הצלחנו לטעון את הנתונים. נסו לרענן בעוד רגע.");
      setState("in");
      return;
    }
    setError("");
    setView(data.view);
    setState("in");
  }, []);

  const load = useCallback(() => {
    setBusy(true);
    api<DataRes>("/api/portal/data").then(apply);
  }, [apply]);

  useEffect(() => {
    api<DataRes>("/api/portal/data").then(apply);
  }, [apply]);

  const logout = async () => {
    await api("/api/portal/logout", { method: "POST" });
    setView(null);
    setState("out");
  };

  if (state === "loading")
    return (
      <Shell>
        <div className="flex justify-center py-40">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-400" aria-label="טוען" />
        </div>
      </Shell>
    );

  if (state === "out") return <Login onIn={load} />;

  return (
    <Shell>
      <header className="sticky top-0 z-20 bg-[#030712]/90 backdrop-blur border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3">
            <img src="/icon-192.png" alt="" className="w-9 h-9 rounded-lg" />
            <div className="leading-tight">
              <div className="font-black text-white">3AI</div>
              <div className="text-xs text-slate-400">אזור לקוחות</div>
            </div>
          </Link>
          <div className="flex items-center gap-1">
            <button onClick={load} disabled={busy} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 disabled:opacity-50" aria-label="רענון">
              <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />
            </button>
            <button onClick={logout} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5">
              <LogOut className="w-4 h-4" /> יציאה
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {error && (
          <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 text-red-200 px-4 py-3 text-sm">
            {error}
          </div>
        )}
        {view && <Dashboard view={view} />}
      </main>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div dir="rtl" className="theme-lock min-h-screen bg-[#030712] text-slate-100">
      {children}
    </div>
  );
}

/* ───────── login ───────── */

function Login({ onIn }: { onIn: () => void }) {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const { data } = await api<{ ok?: boolean; error?: string }>("/api/portal/login", { method: "POST", body: JSON.stringify({ user, password }) });
    setBusy(false);
    if (data.ok) return onIn();
    setErr(
      data.error === "blocked"
        ? "יותר מדי ניסיונות. נסו שוב בעוד 15 דקות."
        : data.error === "invalid"
          ? "שם משתמש או סיסמה שגויים."
          : "הכניסה לא זמינה כרגע. נסו שוב מאוחר יותר.",
    );
  };

  const field = "w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/60";
  return (
    <Shell>
      <main id="main-content" className="min-h-screen grid place-items-center px-4">
        <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.03] p-8 space-y-5">
          <div className="flex flex-col items-center gap-3 mb-2 text-center">
            <img src="/icon-192.png" alt="3AI" className="w-14 h-14 rounded-xl" />
            <h1 className="text-xl font-black text-white">אזור לקוחות</h1>
            <p className="text-sm text-slate-400">הפרויקטים, התשלומים ודרישות התשלום שלכם במקום אחד.</p>
          </div>
          <label className="block">
            <span className="text-sm text-slate-300 mb-1.5 block">שם משתמש</span>
            <input value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required dir="ltr" className={field} />
          </label>
          <label className="block">
            <span className="text-sm text-slate-300 mb-1.5 block">סיסמה</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required dir="ltr" className={field} />
          </label>
          {err && (
            <p className="text-sm text-red-300" role="alert">
              {err}
            </p>
          )}
          <button disabled={busy} className="w-full btn-primary py-3 flex items-center justify-center gap-2 disabled:opacity-60">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            כניסה
          </button>
          <p className="text-xs text-slate-500 text-center">אין לכם פרטי כניסה או ששכחתם סיסמה? פנו אלינו ונשלח לכם.</p>
        </form>
      </main>
    </Shell>
  );
}

/* ───────── dashboard ───────── */

function Stat({ label, value, sub, icon, tone = "slate" }: { label: string; value: string; sub?: string; icon: React.ReactNode; tone?: "slate" | "red" | "green" }) {
  const ring = tone === "red" ? "border-red-500/30 bg-red-500/[0.06]" : tone === "green" ? "border-green-500/25 bg-green-500/[0.05]" : "border-white/10 bg-white/[0.03]";
  return (
    <div className={`rounded-xl border p-4 ${ring}`}>
      <div className="flex items-center gap-2 text-xs text-slate-400">
        {icon} {label}
      </div>
      <div className="text-2xl font-black text-white mt-1 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-slate-400 mt-0.5">{sub}</div>}
    </div>
  );
}

function StatusChip({ status, dueDate }: { status: "paid" | "pending" | "open" | "overdue"; dueDate?: string }) {
  const overdue = status === "overdue" || (status === "pending" && dueDate && dueDate < todayLocal());
  if (status === "paid")
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border bg-green-500/15 text-green-300 border-green-500/30 whitespace-nowrap">
        <Check className="w-3 h-3" /> שולם
      </span>
    );
  if (overdue)
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border bg-red-500/15 text-red-300 border-red-500/30 whitespace-nowrap">
        <AlertTriangle className="w-3 h-3" /> עבר המועד
      </span>
    );
  return <span className="inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-full border bg-amber-500/15 text-amber-200 border-amber-500/30 whitespace-nowrap">לתשלום</span>;
}

const todayLocal = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());

const PROJECT_STATUS = { active: "פעיל", paused: "מושהה", done: "הושלם" } as const;

function Dashboard({ view }: { view: PortalView }) {
  const { client, business, projects, docs, totals } = view;
  const vatNote = business.vatRate > 0 ? "כולל מע״מ" : "";
  const greet = client.contactName ? `שלום ${client.contactName.split(" ")[0]}` : "שלום";

  return (
    <>
      <section>
        <h1 className="text-2xl sm:text-3xl font-black text-white">{greet} 👋</h1>
        <p className="text-slate-400 mt-1">{client.name}: כאן רואים את הפרויקטים, את התשלומים ואת דרישות התשלום שלכם.</p>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-label="סיכום">
        <Stat
          label="יתרה לתשלום"
          icon={<CircleDollarSign className="w-4 h-4" />}
          value={money(totals.open)}
          sub={totals.overdue > 0 ? `מתוכם ${money(totals.overdue)} שמועדם עבר` : vatNote}
          tone={totals.overdue > 0 ? "red" : "slate"}
        />
        <Stat
          label="התשלום הבא"
          icon={<CalendarClock className="w-4 h-4" />}
          value={totals.next ? money(totals.next.amount) : "—"}
          sub={totals.next ? `${fmtDay(totals.next.dueDate)} · ${totals.next.project}` : "אין תשלומים קרובים"}
        />
        <Stat label="שולם עד היום" icon={<Check className="w-4 h-4" />} value={money(totals.paid)} sub={vatNote} tone="green" />
      </section>

      {docs.length > 0 && (
        <section className="rounded-xl border border-white/10 bg-white/[0.03]">
          <h2 className="flex items-center gap-2 px-4 py-3 border-b border-white/10 font-bold text-white">
            <FileText className="w-4 h-4 text-cyan-300" /> דרישות תשלום
          </h2>
          <ul className="divide-y divide-white/5">
            {docs.map((d) => (
              <li key={d.number} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <div className="min-w-0 basis-full sm:basis-auto sm:flex-1">
                  <div className="font-semibold text-white">דרישת תשלום מס׳ {d.number}</div>
                  <div className="text-xs text-slate-400">
                    הופקה {fmtDay(d.issuedAt)} · לתשלום עד {fmtDay(d.dueDate)}
                  </div>
                </div>
                <div className="font-bold tabular-nums text-white">{money(d.total)}</div>
                <StatusChip status={d.status} />
                <a href={`/d/${d.token}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold border border-white/10 text-slate-200 hover:bg-white/5">
                  <ExternalLink className="w-4 h-4" /> צפייה והורדה
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 font-bold text-white text-lg">
          <FolderKanban className="w-5 h-5 text-cyan-300" /> הפרויקטים שלכם
          {vatNote && <span className="text-xs font-normal text-slate-500">(סכומי התשלומים {vatNote})</span>}
        </h2>
        {projects.length === 0 && <p className="text-sm text-slate-400">עוד אין פרויקטים להצגה.</p>}
        {projects.map((p, i) => (
          <article key={i} className="rounded-xl border border-white/10 bg-white/[0.03]">
            <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-bold text-white">{p.name}</h3>
                {p.description && <p className="text-sm text-slate-400 mt-0.5 whitespace-pre-line">{p.description}</p>}
              </div>
              <div className="text-left text-sm">
                <div className="text-white font-semibold tabular-nums">
                  {money(p.price)} {p.kind === "retainer" ? "לחודש" : ""} <span className="text-slate-500 font-normal">{business.vatRate > 0 ? "+ מע״מ" : ""}</span>
                </div>
                <div className="text-xs text-slate-400">
                  {PROJECT_STATUS[p.status]} · התחלה {fmtDay(p.startDate)}
                </div>
              </div>
            </div>
            {p.payments.length > 0 && (
              <ul className="divide-y divide-white/5" aria-label={`תשלומים: ${p.name}`}>
                {p.payments.map((x, j) => (
                  <li key={j} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm text-slate-200">{x.label}</div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        {x.status === "paid" && x.paidAt ? `שולם ב-${fmtDay(x.paidAt)}` : `לתשלום עד ${fmtDay(x.dueDate)}`}
                        {x.invoiceNo && ` · חשבונית ${x.invoiceNo}`}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-sm text-white font-semibold tabular-nums">{money(x.amountWithVat)}</span>
                      <StatusChip status={x.status} dueDate={x.dueDate} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </section>

      {(business.paymentInfo || business.phone) && (
        <section className="rounded-xl border border-white/10 bg-white/[0.03] p-4 grid gap-4 sm:grid-cols-2">
          {business.paymentInfo && (
            <div>
              <h2 className="font-bold text-white mb-1">איך משלמים</h2>
              <p className="text-sm text-slate-300 whitespace-pre-line">{business.paymentInfo}</p>
            </div>
          )}
          {business.phone && (
            <div>
              <h2 className="font-bold text-white mb-1">שאלה על תשלום או פרויקט?</h2>
              <p className="text-sm text-slate-400 mb-2">דברו איתנו ישירות, נשמח לעזור.</p>
              <a
                href={`https://wa.me/${intlPhone(business.phone)}?text=${encodeURIComponent(`היי, כאן ${client.name}. `)}`}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold bg-green-500/15 text-green-200 border border-green-500/30 hover:bg-green-500/25"
              >
                <MessageCircle className="w-4 h-4" /> WhatsApp {business.phone}
              </a>
            </div>
          )}
        </section>
      )}
    </>
  );
}
