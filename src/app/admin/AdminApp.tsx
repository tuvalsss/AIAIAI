"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Check,
  CheckCheck,
  ChevronDown,
  Download,
  Inbox,
  Loader2,
  LogOut,
  Mail,
  MailOpen,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import BillingApp from "./BillingApp";

/* ───────────────────────── types ───────────────────────── */

type LeadContext = {
  landing?: string;
  page?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  gclid?: string;
  pages?: number;
  paths?: string[];
  secondsOnSite?: number;
  device?: string;
  os?: string;
  browser?: string;
  country?: string;
  region?: string;
  city?: string;
  ip?: string;
  lang?: string;
};

type Lead = {
  id: string;
  createdAt: string;
  name: string;
  phone: string;
  email: string;
  business: string;
  message: string;
  source: string;
  read: boolean;
  readAt?: string;
  ctx: LeadContext;
};

type StatPoint = { key: string; views: number; visitors: number | null };
type Stats =
  | {
      ok: true;
      range: string;
      bucket: "hour" | "day";
      totals: { views: number; visitors: number | null };
      timeline: StatPoint[];
      breakdowns: Record<string, StatPoint[]>;
    }
  | { ok: false; error: string; detail?: string };

/* ───────────────────────── helpers ───────────────────────── */

const TZ = "Asia/Jerusalem";
const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("he-IL", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const dayKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

function relTime(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "עכשיו";
  if (diff < 3600) return `לפני ${Math.floor(diff / 60)} דק׳`;
  if (diff < 86400) return `לפני ${Math.floor(diff / 3600)} שע׳`;
  if (diff < 86400 * 7) return `לפני ${Math.floor(diff / 86400)} ימים`;
  return fmtDate(iso);
}

const intlPhone = (p: string) => "972" + p.replace(/\D/g, "").replace(/^972/, "").replace(/^0/, "");
const fmtSeconds = (s?: number) => (s === undefined ? "" : s < 60 ? `${s} שנ׳` : `${Math.floor(s / 60)} דק׳ ${s % 60} שנ׳`);
const nf = new Intl.NumberFormat("he-IL");

async function api<T>(url: string, init?: RequestInit): Promise<{ status: number; data: T }> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) }, cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

function sourceOf(l: Lead) {
  const c = l.ctx;
  if (c.utmSource) return c.utmSource + (c.utmCampaign ? ` / ${c.utmCampaign}` : "");
  if (c.gclid) return "Google Ads";
  if (c.referrer) {
    try {
      return new URL(c.referrer).hostname.replace(/^www\./, "");
    } catch {
      return c.referrer;
    }
  }
  return c.landing ? "כניסה ישירה" : "לא ידוע";
}

function exportCsv(leads: Lead[]) {
  const head = ["תאריך", "שם", "טלפון", "סוג עסק", "הודעה", "נקרא", "מקור", "קמפיין", "עמוד נחיתה", "מכשיר", "עיר"];
  const rows = leads.map((l) => [
    fmtDate(l.createdAt),
    l.name,
    l.phone,
    l.business,
    l.message,
    l.read ? "כן" : "לא",
    sourceOf(l),
    l.ctx.utmCampaign || "",
    l.ctx.landing || "",
    [l.ctx.device, l.ctx.os].filter(Boolean).join(" "),
    l.ctx.city || "",
  ]);
  const csv = [head, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `leads-${dayKey(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ───────────────────────── root ───────────────────────── */

export default function AdminApp() {
  const [auth, setAuth] = useState<"loading" | "out" | "in">("loading");
  const [configured, setConfigured] = useState(true);
  const [tab, setTab] = useState<"leads" | "billing" | "stats">("leads");
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [error, setError] = useState("");


  // The owner's own browsing should not count in the site analytics.
  useEffect(() => {
    if (auth === "in") {
      try {
        localStorage.setItem("va-disable", "true");
      } catch {
        // ignore
      }
    }
  }, [auth]);

  // Each load is one storage "list" call, so the list is fetched on open and on demand only.
  const loadLeads = useCallback(async () => {
    setLoadingLeads(true);
    setError("");
    const { status, data } = await api<{ ok: boolean; leads?: Lead[]; error?: string }>("/api/admin/leads");
    setLoadingLeads(false);
    if (status === 401) return setAuth("out");
    if (!data.ok) return setError(data.error === "store_not_configured" ? "האחסון לא מחובר לפרויקט." : "שגיאה בטעינת הפניות. נסה לרענן.");
    setLeads(data.leads || []);
  }, []);

  useEffect(() => {
    api<{ authed: boolean; configured: boolean }>("/api/admin/login").then(({ data }) => {
      setConfigured(data.configured !== false);
      setAuth(data.authed ? "in" : "out");
      if (data.authed) loadLeads();
    });
  }, [loadLeads]);

  const logout = async () => {
    await api("/api/admin/logout", { method: "POST" });
    setLeads(null);
    setAuth("out");
  };

  if (auth === "loading")
    return (
      <Shell>
        <div className="flex justify-center py-40">
          <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
        </div>
      </Shell>
    );

  if (auth === "out") return <Login
        configured={configured}
        onIn={() => {
          setAuth("in");
          loadLeads();
        }}
      />;

  const unread = leads?.filter((l) => !l.read).length || 0;
  const onAuthLost = () => setAuth("out");

  return (
    <Shell>
      <header className="sticky top-0 z-20 bg-[#030712]/90 backdrop-blur border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="" className="w-9 h-9 rounded-lg" />
            <div className="leading-tight hidden sm:block">
              <div className="font-black text-white">3AI</div>
              <div className="text-xs text-slate-400">ניהול</div>
            </div>
          </div>
          <nav className="flex items-center gap-1 bg-white/5 rounded-xl p-1" role="tablist">
            <TabBtn active={tab === "leads"} onClick={() => setTab("leads")} icon={<Inbox className="w-4 h-4" />}>
              פניות
              {unread > 0 && <span className="mr-1 min-w-5 h-5 px-1.5 rounded-full bg-cyan-400 text-black text-xs font-bold grid place-items-center">{unread}</span>}
            </TabBtn>
            <TabBtn active={tab === "billing"} onClick={() => setTab("billing")} icon={<Wallet className="w-4 h-4" />}>
              לקוחות
            </TabBtn>
            <TabBtn active={tab === "stats"} onClick={() => setTab("stats")} icon={<BarChart3 className="w-4 h-4" />}>
              נתונים
            </TabBtn>
          </nav>
          <button onClick={logout} className="flex items-center gap-2 text-sm text-slate-400 hover:text-white px-3 py-2 rounded-lg hover:bg-white/5" aria-label="התנתקות">
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">יציאה</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {error && <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-200 px-4 py-3 text-sm">{error}</div>}
        {tab === "leads" ? (
          <LeadsView leads={leads} setLeads={setLeads} loading={loadingLeads} reload={loadLeads} onAuthLost={() => setAuth("out")} />
        ) : tab === "billing" ? (
          <BillingApp onAuthLost={onAuthLost} />
        ) : (
          <StatsView leads={leads || []} />
        )}
      </main>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="theme-lock min-h-screen bg-[#030712] text-slate-100">{children}</div>;
}

function TabBtn({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${active ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
    >
      {icon}
      {children}
    </button>
  );
}

/* ───────────────────────── login ───────────────────────── */

function Login({ configured, onIn }: { configured: boolean; onIn: () => void }) {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const { data } = await api<{ ok: boolean; error?: string }>("/api/admin/login", { method: "POST", body: JSON.stringify({ user, password }) });
    setBusy(false);
    if (data.ok) return onIn();
    setErr(data.error === "blocked" ? "יותר מדי ניסיונות. נסה שוב בעוד 15 דקות." : data.error === "not_configured" ? "המערכת לא מוגדרת בשרת." : "שם משתמש או סיסמה שגויים.");
  };

  return (
    <Shell>
      <div className="min-h-screen grid place-items-center px-4">
        <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.03] p-8 space-y-5">
          <div className="flex flex-col items-center gap-3 mb-2">
            <img src="/icon-192.png" alt="3AI" className="w-14 h-14 rounded-xl" />
            <h1 className="text-xl font-black text-white">כניסה לניהול</h1>
          </div>
          {!configured && <p className="text-sm text-amber-300">המערכת עוד לא הוגדרה בשרת.</p>}
          <label className="block">
            <span className="text-sm text-slate-300 mb-1.5 block">שם משתמש</span>
            <input
              value={user}
              onChange={(e) => setUser(e.target.value)}
              autoComplete="username"
              required
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/60"
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-300 mb-1.5 block">סיסמה</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              dir="ltr"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-500/60"
            />
          </label>
          {err && <p className="text-sm text-red-300" role="alert">{err}</p>}
          <button disabled={busy} className="w-full btn-primary py-3 flex items-center justify-center gap-2 disabled:opacity-60">
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            כניסה
          </button>
        </form>
      </div>
    </Shell>
  );
}

/* ───────────────────────── leads ───────────────────────── */

function LeadsView({
  leads,
  setLeads,
  loading,
  reload,
  onAuthLost,
}: {
  leads: Lead[] | null;
  setLeads: React.Dispatch<React.SetStateAction<Lead[] | null>>;
  loading: boolean;
  reload: () => void;
  onAuthLost: () => void;
}) {
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const all = useMemo(() => leads || [], [leads]);
  const counts = { all: all.length, unread: all.filter((l) => !l.read).length, read: all.filter((l) => l.read).length };

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return all.filter((l) => {
      if (filter === "unread" && l.read) return false;
      if (filter === "read" && !l.read) return false;
      if (!term) return true;
      return [l.name, l.phone, l.business, l.message, l.ctx.city, l.ctx.utmCampaign].some((v) => v?.toLowerCase().includes(term));
    });
  }, [all, filter, q]);

  const patchRead = async (ids: string[], read: boolean) => {
    if (!ids.length) return;
    setLeads((prev) => prev?.map((l) => (ids.includes(l.id) ? { ...l, read } : l)) || prev);
    const { status, data } = await api<{ ok: boolean }>("/api/admin/leads", { method: "PATCH", body: JSON.stringify({ ids, read }) });
    if (status === 401) return onAuthLost();
    if (!data.ok) reload();
  };

  const remove = async (ids: string[]) => {
    if (!ids.length) return;
    if (!confirm(ids.length === 1 ? "למחוק את הפנייה? אי אפשר לשחזר." : `למחוק ${ids.length} פניות? אי אפשר לשחזר.`)) return;
    setLeads((prev) => prev?.filter((l) => !ids.includes(l.id)) || prev);
    setSelected(new Set());
    const { status, data } = await api<{ ok: boolean }>("/api/admin/leads", { method: "DELETE", body: JSON.stringify({ ids }) });
    if (status === 401) return onAuthLost();
    if (!data.ok) reload();
  };

  const toggleOpen = (l: Lead) => {
    const next = open === l.id ? null : l.id;
    setOpen(next);
    if (next && !l.read) patchRead([l.id], true);
  };

  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const sel = [...selected].filter((id) => shown.some((l) => l.id === id));

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-4">
        <div className="flex gap-1 bg-white/5 rounded-xl p-1 w-fit">
          {(
            [
              ["all", "הכל"],
              ["unread", "לא נקראו"],
              ["read", "נקראו"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${filter === k ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
            >
              {label} <span className="text-slate-500 font-normal">({counts[k]})</span>
            </button>
          ))}
        </div>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="חיפוש לפי שם, טלפון, עסק, עיר..."
            className="w-full bg-white/5 border border-white/10 rounded-xl pr-9 pl-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <ToolBtn onClick={reload} disabled={loading} icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}>
            רענון
          </ToolBtn>
          <ToolBtn onClick={() => patchRead(all.filter((l) => !l.read).map((l) => l.id), true)} disabled={!counts.unread} icon={<CheckCheck className="w-4 h-4" />}>
            סמן הכל כנקרא
          </ToolBtn>
          <ToolBtn onClick={() => exportCsv(shown)} disabled={!shown.length} icon={<Download className="w-4 h-4" />}>
            ייצוא לאקסל
          </ToolBtn>
        </div>
      </div>

      {sel.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm">
          <span className="font-semibold text-cyan-200">{sel.length} נבחרו</span>
          <ToolBtn onClick={() => patchRead(sel, true)} icon={<MailOpen className="w-4 h-4" />}>
            סמן כנקרא
          </ToolBtn>
          <ToolBtn onClick={() => patchRead(sel, false)} icon={<Mail className="w-4 h-4" />}>
            סמן כלא נקרא
          </ToolBtn>
          <ToolBtn onClick={() => remove(sel)} danger icon={<Trash2 className="w-4 h-4" />}>
            מחק
          </ToolBtn>
          <button onClick={() => setSelected(new Set())} className="text-slate-400 hover:text-white mr-auto">
            ביטול
          </button>
        </div>
      )}

      {leads === null ? (
        <div className="flex justify-center py-24">
          <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
        </div>
      ) : shown.length === 0 ? (
        <div className="text-center py-24 text-slate-400">
          <Inbox className="w-10 h-10 mx-auto mb-3 text-slate-600" />
          {all.length === 0 ? "עדיין אין פניות. כל פנייה מהטופס באתר תופיע כאן." : "אין פניות שמתאימות לסינון."}
        </div>
      ) : (
        <ul className="space-y-2">
          {shown.map((l) => (
            <LeadRow
              key={l.id}
              lead={l}
              open={open === l.id}
              selected={selected.has(l.id)}
              onToggle={() => toggleOpen(l)}
              onSelect={() => toggleSel(l.id)}
              onRead={(r) => patchRead([l.id], r)}
              onDelete={() => remove([l.id])}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ToolBtn({ onClick, disabled, icon, children, danger }: { onClick: () => void; disabled?: boolean; icon: React.ReactNode; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
        danger ? "border-red-500/30 text-red-300 hover:bg-red-500/10" : "border-white/10 text-slate-200 hover:bg-white/5"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function LeadRow({
  lead: l,
  open,
  selected,
  onToggle,
  onSelect,
  onRead,
  onDelete,
}: {
  lead: Lead;
  open: boolean;
  selected: boolean;
  onToggle: () => void;
  onSelect: () => void;
  onRead: (read: boolean) => void;
  onDelete: () => void;
}) {
  const c = l.ctx;
  const details: [string, string | undefined][] = [
    ["מקור", sourceOf(l)],
    ["קמפיין", [c.utmCampaign, c.utmTerm && `מילה: ${c.utmTerm}`].filter(Boolean).join(" · ") || undefined],
    ["עמוד נחיתה", c.landing],
    ["נשלח מעמוד", c.page],
    ["עמודים שנצפו", c.pages ? `${c.pages}${c.paths?.length ? ` (${c.paths.join(" ← ")})` : ""}` : undefined],
    ["זמן באתר", fmtSeconds(c.secondsOnSite) || undefined],
    ["מכשיר", [c.device, c.os, c.browser].filter(Boolean).join(" · ") || undefined],
    ["מיקום", [c.city, c.country].filter(Boolean).join(", ") || undefined],
    ["Google Ads", c.gclid ? "כן (gclid)" : undefined],
    ["IP", c.ip],
  ];

  return (
    <li className={`rounded-xl border transition-colors ${l.read ? "border-white/5 bg-white/[0.02]" : "border-cyan-500/25 bg-cyan-500/[0.05]"}`}>
      <div className="flex items-start gap-3 p-4">
        <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`בחר את ${l.name}`} className="mt-1.5 w-4 h-4 accent-cyan-400 shrink-0" />
        <button onClick={onToggle} className="flex-1 min-w-0 text-right" aria-expanded={open}>
          <div className="flex items-center gap-2 flex-wrap">
            {!l.read && <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" aria-label="לא נקרא" />}
            <span className={`text-base ${l.read ? "text-slate-200 font-semibold" : "text-white font-black"}`}>{l.name}</span>
            {l.business && <span className="text-xs px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">{l.business}</span>}
            <span className="text-sm text-slate-400" dir="ltr">
              {l.phone}
            </span>
            <span className="text-xs text-slate-500 mr-auto" title={fmtDate(l.createdAt)}>
              {relTime(l.createdAt)}
            </span>
          </div>
          {l.message && <p className={`mt-1 text-sm text-slate-400 ${open ? "" : "line-clamp-1"}`}>{l.message}</p>}
        </button>
        <ChevronDown className={`w-4 h-4 mt-1.5 text-slate-500 transition-transform shrink-0 ${open ? "rotate-180" : ""}`} />
      </div>

      {open && (
        <div className="px-4 pb-4 pr-11">
          <div className="flex flex-wrap gap-2 mb-4">
            <a href={`tel:${l.phone}`} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500 text-black text-sm font-bold hover:bg-cyan-400">
              <Phone className="w-4 h-4" /> התקשר
            </a>
            <a
              href={`https://wa.me/${intlPhone(l.phone)}?text=${encodeURIComponent(`היי ${l.name.split(" ")[0]}, כאן 3AI. קיבלנו את הפנייה שלך מהאתר 🙂`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-green-600 text-white text-sm font-bold hover:bg-green-500"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </a>
            <ToolBtn onClick={() => onRead(!l.read)} icon={l.read ? <Mail className="w-4 h-4" /> : <Check className="w-4 h-4" />}>
              {l.read ? "סמן כלא נקרא" : "סמן כנקרא"}
            </ToolBtn>
            <ToolBtn onClick={onDelete} danger icon={<Trash2 className="w-4 h-4" />}>
              מחק
            </ToolBtn>
          </div>
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
            <div className="flex gap-2">
              <dt className="text-slate-500 shrink-0">התקבל:</dt>
              <dd className="text-slate-200">{fmtDate(l.createdAt)}</dd>
            </div>
            {details
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex gap-2 min-w-0">
                  <dt className="text-slate-500 shrink-0">{k}:</dt>
                  <dd className="text-slate-200 break-words min-w-0" dir="auto">
                    {v}
                  </dd>
                </div>
              ))}
          </dl>
        </div>
      )}
    </li>
  );
}

/* ───────────────────────── stats ───────────────────────── */

const DIM_LABELS: Record<string, string> = {
  requestPath: "עמודים נצפים",
  referrerHostname: "מאיפה הגיעו",
  utmSource: "מקור קמפיין (utm_source)",
  utmCampaign: "קמפיינים",
  country: "מדינות",
  deviceType: "סוג מכשיר",
  browserName: "דפדפנים",
  osName: "מערכות הפעלה",
};

function StatsView({ leads }: { leads: Lead[] }) {
  const [range, setRange] = useState("7d");
  const [stats, setStats] = useState<Stats | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let alive = true;
    api<Stats>(`/api/admin/stats?range=${range}`).then(({ data }) => alive && setStats(data));
    return () => {
      alive = false;
    };
  }, [range]);

  const leadStats = useMemo(() => {
    const days = 30;
    const byDay: StatPoint[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now - i * 86400_000);
      byDay.push({ key: dayKey(d), views: 0, visitors: null });
    }
    const idx = new Map(byDay.map((p, i) => [p.key, i]));
    const count = (pred: (l: Lead) => boolean) => leads.filter(pred).length;
    const tally = (fn: (l: Lead) => string) => {
      const m = new Map<string, number>();
      leads.forEach((l) => m.set(fn(l), (m.get(fn(l)) || 0) + 1));
      return [...m.entries()].map(([key, views]) => ({ key, views, visitors: null })).sort((a, b) => b.views - a.views).slice(0, 8);
    };
    leads.forEach((l) => {
      const i = idx.get(dayKey(new Date(l.createdAt)));
      if (i !== undefined) byDay[i].views += 1;
    });
    return {
      total: leads.length,
      unread: count((l) => !l.read),
      week: count((l) => now - new Date(l.createdAt).getTime() < 7 * 86400_000),
      month: count((l) => now - new Date(l.createdAt).getTime() < 30 * 86400_000),
      byDay,
      byBusiness: tally((l) => l.business || "לא צוין"),
      bySource: tally(sourceOf),
      byDevice: tally((l) => l.ctx.device || "לא ידוע"),
    };
  }, [leads, now]);

  const visitorsInRange = stats?.ok ? stats.totals.visitors : null;
  const leadsInRange = leads.filter((l) => now - new Date(l.createdAt).getTime() < ({ "24h": 1, "7d": 7, "30d": 30, "90d": 90 }[range] || 7) * 86400_000).length;
  const conversion = visitorsInRange ? ((leadsInRange / visitorsInRange) * 100).toFixed(1) + "%" : "—";

  return (
    <div className="space-y-8">
      {/* Leads */}
      <section>
        <h2 className="text-lg font-black text-white mb-3">פניות</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <Kpi label="סה״כ פניות" value={nf.format(leadStats.total)} />
          <Kpi label="לא נקראו" value={nf.format(leadStats.unread)} accent={leadStats.unread > 0} />
          <Kpi label="7 ימים אחרונים" value={nf.format(leadStats.week)} />
          <Kpi label="30 ימים אחרונים" value={nf.format(leadStats.month)} />
        </div>
        <Card title="פניות ביום (30 ימים)">
          <Columns points={leadStats.byDay} label={(p) => new Intl.DateTimeFormat("he-IL", { day: "numeric", month: "numeric" }).format(new Date(p.key))} unit="פניות" />
        </Card>
        <div className="grid md:grid-cols-3 gap-3 mt-3">
          <Card title="לפי סוג עסק">
            <Ranked points={leadStats.byBusiness} unit="פניות" />
          </Card>
          <Card title="לפי מקור">
            <Ranked points={leadStats.bySource} unit="פניות" />
          </Card>
          <Card title="לפי מכשיר">
            <Ranked points={leadStats.byDevice} unit="פניות" />
          </Card>
        </div>
      </section>

      {/* Traffic */}
      <section>
        <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
          <h2 className="text-lg font-black text-white">כניסות לאתר</h2>
          <div className="flex gap-1 bg-white/5 rounded-xl p-1">
            {(
              [
                ["24h", "24 שעות"],
                ["7d", "7 ימים"],
                ["30d", "30 ימים"],
                ["90d", "90 ימים"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => {
                  if (k === range) return;
                  setStats(null);
                  setRange(k);
                }} className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${range === k ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {stats === null ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
          </div>
        ) : !stats.ok ? (
          <TrafficSetup error={stats.error} />
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <Kpi label="מבקרים ייחודיים" value={stats.totals.visitors === null ? "—" : nf.format(stats.totals.visitors)} />
              <Kpi label="צפיות בעמודים" value={nf.format(stats.totals.views)} />
              <Kpi label="פניות בתקופה" value={nf.format(leadsInRange)} />
              <Kpi label="יחס המרה" value={conversion} />
            </div>
            <Card title={stats.bucket === "hour" ? "מבקרים לפי שעה" : "מבקרים לפי יום"}>
              <Columns
                points={stats.timeline.map((p) => ({ ...p, views: p.visitors ?? p.views }))}
                label={(p) =>
                  new Intl.DateTimeFormat("he-IL", stats.bucket === "hour" ? { hour: "2-digit", timeZone: TZ } : { day: "numeric", month: "numeric", timeZone: TZ }).format(new Date(p.key))
                }
                unit={stats.timeline.some((p) => p.visitors !== null) ? "מבקרים" : "צפיות"}
              />
            </Card>
            <div className="grid md:grid-cols-2 gap-3 mt-3">
              {Object.entries(DIM_LABELS).map(([dim, title]) =>
                stats.breakdowns[dim]?.length ? (
                  <Card key={dim} title={title}>
                    <Ranked points={stats.breakdowns[dim]} unit="צפיות" ltr={dim === "requestPath" || dim === "referrerHostname"} />
                  </Card>
                ) : null
              )}
            </div>
            <p className="text-xs text-slate-500 mt-3">הנתונים מ-Vercel Web Analytics: נספרים בלי עוגיות, בלי בוטים, ומתעדכנים כל כמה דקות. הכניסות שלך מהדפדפן הזה לא נספרות.</p>
          </>
        )}
      </section>
    </div>
  );
}

function TrafficSetup({ error }: { error: string }) {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-5 text-sm text-slate-200 space-y-3">
      <p className="font-bold text-amber-200">
        {error === "not_enabled" ? "צריך להפעיל את Web Analytics בפרויקט ב-Vercel." : error === "not_configured" ? "נתוני הכניסות עוד לא מחוברים." : `לא הצלחנו למשוך נתוני כניסות (${error}).`}
      </p>
      <ol className="list-decimal pr-5 space-y-1 text-slate-300">
        <li>
          ב-Vercel: פרויקט <b>aiaiai</b> ← לשונית <b>Analytics</b> ← <b>Enable</b>.
        </li>
        <li>
          ב-Vercel: Account Settings ← <b>Tokens</b> ← Create, עם Scope של הצוות שלך.
        </li>
        <li>
          בפרויקט: Settings ← Environment Variables ← <code className="text-cyan-300">VERCEL_ANALYTICS_TOKEN</code> עם הטוקן, ואז Redeploy.
        </li>
      </ol>
      <p className="text-slate-400">הפניות עצמן נשמרות ומוצגות גם בלי זה.</p>
    </div>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${accent ? "border-cyan-500/30 bg-cyan-500/[0.06]" : "border-white/10 bg-white/[0.03]"}`}>
      <div className="text-xs text-slate-400 mb-1">{label}</div>
      <div className="text-2xl font-black text-white tabular-nums">{value}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <h3 className="text-sm font-bold text-slate-300 mb-3">{title}</h3>
      {children}
    </div>
  );
}

/** Single-series column chart; hover/focus shows the exact value. */
function Columns({ points, label, unit }: { points: StatPoint[]; label: (p: StatPoint) => string; unit: string }) {
  const max = Math.max(1, ...points.map((p) => p.views));
  if (!points.length) return <p className="text-sm text-slate-500 py-6 text-center">אין נתונים לתקופה.</p>;
  const every = Math.ceil(points.length / 8);
  return (
    <div dir="ltr">
      <div className="flex items-end gap-[2px] h-40 border-b border-white/10">
        {points.map((p) => (
          <div key={p.key} className="group relative flex-1 h-full flex items-end" tabIndex={0} aria-label={`${label(p)}: ${p.views} ${unit}`}>
            <div className="w-full rounded-t-[4px] bg-cyan-400/80 group-hover:bg-cyan-300 group-focus:bg-cyan-300 transition-colors" style={{ height: `${(p.views / max) * 100}%`, minHeight: p.views ? 2 : 0 }} />
            <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block group-focus:block whitespace-nowrap rounded-md bg-slate-800 border border-white/10 px-2 py-1 text-xs text-white z-10" dir="rtl">
              {label(p)}: <b>{nf.format(p.views)}</b> {unit}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-[2px] mt-1">
        {points.map((p, i) => (
          <div key={p.key} className="flex-1 text-[10px] text-slate-500 text-center overflow-visible whitespace-nowrap">
            {i % every === 0 ? label(p) : ""}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Ranked horizontal bars, values as text. */
function Ranked({ points, unit, ltr }: { points: StatPoint[]; unit: string; ltr?: boolean }) {
  const max = Math.max(1, ...points.map((p) => p.views));
  if (!points.length) return <p className="text-sm text-slate-500">אין נתונים.</p>;
  return (
    <ul className="space-y-2">
      {points.map((p) => (
        <li key={p.key} className="text-sm" title={`${p.key}: ${p.views} ${unit}`}>
          <div className="flex justify-between gap-3 mb-1">
            <span className="text-slate-200 truncate" dir={ltr ? "ltr" : "auto"}>
              {p.key}
            </span>
            <span className="text-slate-400 tabular-nums shrink-0">{nf.format(p.views)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/5">
            <div className="h-full rounded-full bg-cyan-400/80" style={{ width: `${(p.views / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
