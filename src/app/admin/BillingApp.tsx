"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CircleDollarSign,
  Copy,
  Download,
  ExternalLink,
  FileText,
  KeyRound,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react";
import DocView from "@/components/billing/DocView";
import {
  addDays,
  addMonths,
  allPayments,
  buildSchedule,
  clientBalance,
  docStatus,
  docTotals,
  fmtDay,
  money,
  newId,
  newToken,
  round2,
  today,
  withVat,
  type BillingData,
  type BillingDoc,
  type BusinessSettings,
  type Client,
  type DocLine,
  type Payment,
  type Project,
  type ProjectKind,
  type ScheduleKind,
} from "@/lib/billing";
import { blobToBase64, docToPdf, downloadBlob, pdfFileName, sharePdf } from "@/lib/doc-pdf";

/* ───────────────────────── shared bits ───────────────────────── */

type View = { name: "overview" } | { name: "clients" } | { name: "client"; id: string } | { name: "docs" } | { name: "settings" };
type Commit = (fn: (d: BillingData) => void) => Promise<boolean>;

const METHODS = ["העברה בנקאית", "ביט", "פייבוקס", "אשראי", "מזומן", "צ׳ק", "אחר"];
const intlPhone = (p: string) => "972" + p.replace(/\D/g, "").replace(/^972/, "").replace(/^0/, "");
const parseAmount = (s: string) => {
  const n = Number(String(s).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? round2(n) : 0;
};
const monthKey = (day: string) => day.slice(0, 7);
const monthLabel = (key: string) => {
  const [y, m] = key.split("-");
  return `${m}/${y.slice(2)}`;
};

const inputCls =
  "w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60";

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="text-sm text-slate-300 mb-1 block">{label}</span>
      {children}
      {hint && <span className="text-xs text-slate-500 mt-1 block">{hint}</span>}
    </label>
  );
}

function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${wide ? "max-w-4xl" : "max-w-lg"} rounded-2xl border border-white/10 bg-[#0b1120] shadow-2xl my-4`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="font-black text-white">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5" aria-label="סגירה">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function Btn({
  children,
  onClick,
  kind = "ghost",
  disabled,
  type = "button",
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  kind?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
  title?: string;
}) {
  const cls =
    kind === "primary"
      ? "bg-cyan-400 text-slate-950 hover:bg-cyan-300"
      : kind === "danger"
        ? "border border-red-500/30 text-red-300 hover:bg-red-500/10"
        : "border border-white/10 text-slate-200 hover:bg-white/5";
  return (
    <button type={type} onClick={onClick} disabled={disabled} title={title} className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${cls}`}>
      {children}
    </button>
  );
}

function Chip({ tone, children }: { tone: "green" | "amber" | "red" | "slate" | "cyan"; children: React.ReactNode }) {
  const map = {
    green: "bg-green-500/15 text-green-300 border-green-500/30",
    amber: "bg-amber-500/15 text-amber-200 border-amber-500/30",
    red: "bg-red-500/15 text-red-300 border-red-500/30",
    slate: "bg-white/5 text-slate-300 border-white/10",
    cyan: "bg-cyan-500/15 text-cyan-200 border-cyan-500/30",
  };
  return <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border whitespace-nowrap ${map[tone]}`}>{children}</span>;
}

function paymentChip(p: Payment) {
  if (p.status === "paid") return <Chip tone="green"><Check className="w-3 h-3" /> שולם</Chip>;
  if (p.dueDate < today()) return <Chip tone="red"><AlertTriangle className="w-3 h-3" /> באיחור</Chip>;
  return <Chip tone="amber">ממתין</Chip>;
}

/* ───────────────────────── root ───────────────────────── */

async function fetchBilling() {
  try {
    const res = await fetch("/api/admin/billing", { cache: "no-store" });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: BillingData; email?: boolean; error?: string };
    return { status: res.status, ...j };
  } catch {
    return { status: 0, ok: false, error: "network" };
  }
}

export default function BillingApp({ onAuthLost }: { onAuthLost: () => void }) {
  const [data, setData] = useState<BillingData | null>(null);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<View>({ name: "overview" });
  const [openDoc, setOpenDoc] = useState<string | null>(null);
  const [draft, setDraft] = useState<DocDraft | null>(null);
  const dataRef = useRef<BillingData | null>(null);
  const authLost = useRef(onAuthLost);
  useEffect(() => {
    dataRef.current = data;
    authLost.current = onAuthLost;
  });

  type Loaded = { status: number; ok?: boolean; data?: BillingData; email?: boolean; error?: string };
  const apply = useCallback((j: Loaded) => {
    if (j.status === 401) return authLost.current();
    setError("");
    if (!j.ok || !j.data) return setError(j.error === "store_not_configured" ? "האחסון לא מחובר לפרויקט." : "שגיאה בטעינת הנתונים. נסה לרענן.");
    setData(j.data);
    setEmailEnabled(Boolean(j.email));
  }, []);
  const load = useCallback(() => fetchBilling().then(apply), [apply]);

  useEffect(() => {
    fetchBilling().then(apply);
  }, [apply]);

  /** Applies a change locally right away, then saves; rolls back if the save fails. */
  const commit: Commit = useCallback(
    async (fn) => {
      const base = dataRef.current;
      if (!base) return false;
      const next = structuredClone(base);
      fn(next);
      setData(next);
      setSaving(true);
      setError("");
      try {
        const res = await fetch("/api/admin/billing", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: next, baseRev: base.rev }),
        });
        if (res.status === 401) {
          authLost.current();
          return false;
        }
        const j = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: BillingData; error?: string };
        if (!j.ok || !j.data) {
          setData(base);
          if (j.error === "conflict") {
            setError("הנתונים השתנו בחלון אחר. טענתי את הגרסה העדכנית, נסה שוב.");
            await load();
          } else setError("השמירה נכשלה. נסה שוב.");
          return false;
        }
        setData(j.data);
        return true;
      } catch {
        setData(base);
        setError("אין חיבור. השינוי לא נשמר.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [load],
  );

  if (!data)
    return error ? (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 text-red-200 px-4 py-3 text-sm">{error}</div>
    ) : (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
      </div>
    );

  const doc = openDoc ? data.docs.find((d) => d.id === openDoc) : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-1 bg-white/5 rounded-xl p-1 overflow-x-auto" aria-label="ניהול לקוחות וכספים">
          {(
            [
              ["overview", "סקירה", CircleDollarSign],
              ["clients", "לקוחות", Users],
              ["docs", "דרישות תשלום", FileText],
              ["settings", "הגדרות", Settings],
            ] as const
          ).map(([name, label, Icon]) => {
            const active = view.name === name || (name === "clients" && view.name === "client");
            return (
              <button
                key={name}
                onClick={() => setView({ name } as View)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold whitespace-nowrap ${active ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            );
          })}
        </nav>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {saving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> שומר…
            </>
          ) : (
            <>
              <Check className="w-3.5 h-3.5 text-green-400" /> נשמר
            </>
          )}
          <button onClick={load} className="p-1.5 rounded-lg hover:bg-white/5" aria-label="רענון" title="רענון">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 text-red-200 px-4 py-3 text-sm">{error}</div>}

      {view.name === "overview" && <Overview data={data} commit={commit} go={setView} onRequest={setDraft} />}
      {view.name === "clients" && <ClientsList data={data} commit={commit} go={setView} />}
      {view.name === "client" && <ClientView data={data} id={view.id} commit={commit} go={setView} onRequest={setDraft} openDoc={setOpenDoc} />}
      {view.name === "docs" && <DocsList data={data} openDoc={setOpenDoc} onNew={() => setDraft({ clientId: data.clients[0]?.id || "", lines: [{ description: "", quantity: 1, unitPrice: 0 }], paymentIds: [] })} />}
      {view.name === "settings" && <SettingsView data={data} commit={commit} emailEnabled={emailEnabled} />}

      {draft && (
        <DocEditor
          data={data}
          draft={draft}
          onClose={() => setDraft(null)}
          onCreate={async (doc) => {
            const ok = await commit((d) => {
              d.docs.push(doc);
              d.nextDocNumber = doc.number + 1;
              for (const pr of d.projects) for (const p of pr.payments) if (doc.paymentIds.includes(p.id)) p.docId = doc.id;
            });
            if (ok) {
              setDraft(null);
              setOpenDoc(doc.id);
            }
          }}
        />
      )}
      {doc && <DocModal data={data} doc={doc} emailEnabled={emailEnabled} commit={commit} onClose={() => setOpenDoc(null)} />}
    </div>
  );
}

/* ───────────────────────── overview ───────────────────────── */

function Overview({ data, commit, go, onRequest }: { data: BillingData; commit: Commit; go: (v: View) => void; onRequest: (d: DocDraft) => void }) {
  const [paying, setPaying] = useState<{ projectId: string; payment: Payment } | null>(null);
  const t = today();
  const pays = useMemo(() => allPayments(data), [data]);
  const thisMonth = monthKey(t);
  const thisYear = t.slice(0, 4);
  const sum = (list: { amount: number }[]) => round2(list.reduce((s, p) => s + p.amount, 0));
  const paid = pays.filter((p) => p.status === "paid");
  const pending = pays.filter((p) => p.status === "pending");
  const overdue = pending.filter((p) => p.dueDate < t).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcoming = pending.filter((p) => p.dueDate >= t && p.dueDate <= addDays(t, 30)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const collected = Array.from({ length: 12 }, (_, i) => {
    const key = monthKey(addMonths(thisMonth + "-01", i - 11));
    return { key, value: sum(paid.filter((p) => monthKey(p.paidAt || p.dueDate) === key)) };
  });
  const expected = Array.from({ length: 6 }, (_, i) => {
    const key = monthKey(addMonths(thisMonth + "-01", i));
    return { key, value: sum(pending.filter((p) => monthKey(p.dueDate) === key)) };
  });

  const vat = data.settings.vatRate;
  const request = (p: (typeof pays)[number]) =>
    onRequest({
      clientId: p.project.clientId,
      projectId: p.project.id,
      paymentIds: [p.id],
      lines: [{ description: `${p.project.name} – ${p.label}`, quantity: 1, unitPrice: p.amount }],
      dueDate: p.dueDate > t ? p.dueDate : addDays(t, 7),
    });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="נגבה החודש" value={money(sum(paid.filter((p) => monthKey(p.paidAt || "") === thisMonth)))} />
        <Kpi label={`נגבה ב-${thisYear}`} value={money(sum(paid.filter((p) => (p.paidAt || "").startsWith(thisYear))))} />
        <Kpi label="פתוח לגבייה" value={money(sum(pending))} accent />
        <Kpi label={`באיחור (${overdue.length})`} value={money(sum(overdue))} danger={overdue.length > 0} />
      </div>
      <p className="text-xs text-slate-500 -mt-2">הסכומים לפני מע״מ{vat ? ` (${vat}%)` : ""}.</p>

      {data.projects.length === 0 && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-5 text-sm text-slate-200">
          <p className="font-bold text-white mb-1">מתחילים</p>
          <p>
            הלקוחות הקיימים כבר בפנים. היכנס ל<button className="text-cyan-300 underline" onClick={() => go({ name: "clients" })}>לקוחות</button>, בחר לקוח
            והוסף לו פרויקט עם מחיר ותשלומים. משם הכל מתעדכן כאן לבד.
          </p>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <PayList title="באיחור" empty="אין תשלומים באיחור 🎉" items={overdue} vat={vat} onPaid={(p) => setPaying({ projectId: p.project.id, payment: p })} onRequest={request} go={go} />
        <PayList title="צפויים ב-30 הימים הקרובים" empty="אין תשלומים צפויים בחודש הקרוב." items={upcoming} vat={vat} onPaid={(p) => setPaying({ projectId: p.project.id, payment: p })} onRequest={request} go={go} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Panel title="נגבה לפי חודש (12 חודשים)">
          <Bars points={collected} />
        </Panel>
        <Panel title="צפוי לגבייה לפי חודש (6 חודשים)">
          <Bars points={expected} muted />
        </Panel>
      </div>

      {paying && (
        <PaidModal
          payment={paying.payment}
          onClose={() => setPaying(null)}
          onSave={async (patch) => {
            const ok = await commit((d) => {
              const p = d.projects.find((x) => x.id === paying.projectId)?.payments.find((x) => x.id === paying.payment.id);
              if (p) Object.assign(p, patch);
            });
            if (ok) setPaying(null);
          }}
        />
      )}
    </div>
  );
}

function Kpi({ label, value, accent, danger }: { label: string; value: string; accent?: boolean; danger?: boolean }) {
  return (
    <div className={`rounded-xl border p-4 ${danger ? "border-red-500/30 bg-red-500/[0.06]" : accent ? "border-cyan-500/30 bg-cyan-500/[0.06]" : "border-white/10 bg-white/[0.03]"}`}>
      <div className="text-xs text-slate-400 mb-1">{label}</div>
      <div className="text-xl sm:text-2xl font-black text-white tabular-nums">{value}</div>
    </div>
  );
}

function Panel({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-bold text-slate-300">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Single-series columns; hover/focus shows the exact amount. */
function Bars({ points, muted }: { points: { key: string; value: number }[]; muted?: boolean }) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <div dir="ltr">
      <div className="flex items-end gap-1 h-36 border-b border-white/10">
        {points.map((p) => (
          <div key={p.key} className="group relative flex-1 h-full flex items-end" tabIndex={0} aria-label={`${monthLabel(p.key)}: ${money(p.value)}`}>
            <div
              className={`w-full rounded-t-[4px] transition-colors ${muted ? "bg-slate-400/50 group-hover:bg-slate-300/70" : "bg-cyan-400/80 group-hover:bg-cyan-300"}`}
              style={{ height: `${(p.value / max) * 100}%`, minHeight: p.value ? 2 : 0 }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block group-focus:block whitespace-nowrap rounded-md bg-slate-800 border border-white/10 px-2 py-1 text-xs text-white z-10">
              {monthLabel(p.key)}: <b>{money(p.value)}</b>
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-1 mt-1">
        {points.map((p, i) => (
          <div key={p.key} className="flex-1 text-[10px] text-slate-500 text-center whitespace-nowrap">
            {/* On narrow screens long series show every other month */}
            <span className={points.length > 8 && i % 2 ? "hidden sm:inline" : ""}>{monthLabel(p.key)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PayList({
  title,
  empty,
  items,
  vat,
  onPaid,
  onRequest,
  go,
}: {
  title: string;
  empty: string;
  items: ReturnType<typeof allPayments>;
  vat: number;
  onPaid: (p: ReturnType<typeof allPayments>[number]) => void;
  onRequest: (p: ReturnType<typeof allPayments>[number]) => void;
  go: (v: View) => void;
}) {
  return (
    <Panel title={title}>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500 py-4 text-center">{empty}</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {items.slice(0, 12).map((p) => (
            <li key={p.id} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <div className="flex-1 min-w-[10rem]">
                <button onClick={() => go({ name: "client", id: p.project.clientId })} className="font-semibold text-white hover:text-cyan-300 text-sm text-right">
                  {p.client?.name || "לקוח"}
                </button>
                <div className="text-xs text-slate-400">
                  {p.project.name} · {p.label} · {fmtDay(p.dueDate)}
                </div>
              </div>
              <div className="text-left">
                <div className="font-bold text-white tabular-nums text-sm">{money(p.amount)}</div>
                {vat > 0 && <div className="text-[11px] text-slate-500 tabular-nums">{money(withVat(p.amount, vat))} כולל מע״מ</div>}
              </div>
              <div className="flex gap-1.5">
                <Btn onClick={() => onPaid(p)} title="סימון כשולם">
                  <Check className="w-4 h-4" /> שולם
                </Btn>
                <Btn onClick={() => onRequest(p)} title="הפקת דרישת תשלום">
                  <FileText className="w-4 h-4" />
                </Btn>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ───────────────────────── clients ───────────────────────── */

function ClientsList({ data, commit, go }: { data: BillingData; commit: Commit; go: (v: View) => void }) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const list = data.clients.filter((c) => !q || [c.name, c.contactName, c.phone, c.email].join(" ").toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[12rem]">
          <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לקוח" className={`${inputCls} pr-9`} />
        </div>
        <Btn kind="primary" onClick={() => setAdding(true)}>
          <Plus className="w-4 h-4" /> לקוח חדש
        </Btn>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map((c) => {
          const bal = clientBalance(data, c.id);
          const active = data.projects.filter((p) => p.clientId === c.id && p.status === "active").length;
          return (
            <button key={c.id} onClick={() => go({ name: "client", id: c.id })} className="text-right rounded-xl border border-white/10 bg-white/[0.03] hover:border-cyan-500/40 p-4 transition-colors">
              <div className="font-black text-white">{c.name}</div>
              <div className="text-xs text-slate-400 mt-0.5 min-h-[1rem]">{[c.contactName, c.phone].filter(Boolean).join(" · ")}</div>
              <div className="flex justify-between mt-3 text-sm">
                <span className="text-slate-400">{active} פרויקטים פעילים</span>
                <span className={bal.open > 0 ? "text-amber-200 font-bold tabular-nums" : "text-slate-500 tabular-nums"}>{bal.open > 0 ? `פתוח ${money(bal.open)}` : "אין חוב"}</span>
              </div>
            </button>
          );
        })}
        {list.length === 0 && <p className="text-sm text-slate-500">לא נמצאו לקוחות.</p>}
      </div>
      {adding && (
        <ClientForm
          onClose={() => setAdding(false)}
          onSave={async (fields) => {
            const id = newId();
            const ok = await commit((d) => {
              d.clients.push({ id, createdAt: new Date().toISOString(), ...fields });
            });
            if (ok) {
              setAdding(false);
              go({ name: "client", id });
            }
          }}
        />
      )}
    </div>
  );
}

type ClientFields = Omit<Client, "id" | "createdAt">;

function ClientForm({ initial, onClose, onSave }: { initial?: Client; onClose: () => void; onSave: (f: ClientFields) => void }) {
  const [f, setF] = useState<ClientFields>({
    name: initial?.name || "",
    contactName: initial?.contactName || "",
    phone: initial?.phone || "",
    email: initial?.email || "",
    taxId: initial?.taxId || "",
    address: initial?.address || "",
    notes: initial?.notes || "",
  });
  const set = (k: keyof ClientFields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title={initial ? "עריכת לקוח" : "לקוח חדש"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (f.name.trim()) onSave({ ...f, name: f.name.trim() });
        }}
      >
        <Field label="שם הלקוח / החברה *">
          <input value={f.name} onChange={set("name")} required className={inputCls} autoFocus />
        </Field>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="איש קשר">
            <input value={f.contactName} onChange={set("contactName")} className={inputCls} />
          </Field>
          <Field label="טלפון">
            <input value={f.phone} onChange={set("phone")} type="tel" dir="ltr" className={inputCls} />
          </Field>
          <Field label="אימייל">
            <input value={f.email} onChange={set("email")} type="email" dir="ltr" className={inputCls} />
          </Field>
          <Field label="ח.פ / ע.מ">
            <input value={f.taxId} onChange={set("taxId")} dir="ltr" className={inputCls} />
          </Field>
        </div>
        <Field label="כתובת">
          <input value={f.address} onChange={set("address")} className={inputCls} />
        </Field>
        <Field label="הערות">
          <textarea value={f.notes} onChange={set("notes")} rows={2} className={inputCls} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Btn onClick={onClose}>ביטול</Btn>
          <Btn kind="primary" type="submit">שמירה</Btn>
        </div>
      </form>
    </Modal>
  );
}

function ClientView({
  data,
  id,
  commit,
  go,
  onRequest,
  openDoc,
}: {
  data: BillingData;
  id: string;
  commit: Commit;
  go: (v: View) => void;
  onRequest: (d: DocDraft) => void;
  openDoc: (id: string) => void;
}) {
  const client = data.clients.find((c) => c.id === id);
  const [editing, setEditing] = useState(false);
  const [newProject, setNewProject] = useState(false);
  if (!client)
    return (
      <p className="text-slate-400">
        הלקוח לא נמצא. <button className="text-cyan-300 underline" onClick={() => go({ name: "clients" })}>חזרה ללקוחות</button>
      </p>
    );
  const projects = data.projects.filter((p) => p.clientId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const docs = data.docs.filter((d) => d.clientId === id).sort((a, b) => b.number - a.number);
  const bal = clientBalance(data, id);

  return (
    <div className="space-y-5">
      <button onClick={() => go({ name: "clients" })} className="flex items-center gap-1 text-sm text-slate-400 hover:text-white">
        <ArrowRight className="w-4 h-4" /> כל הלקוחות
      </button>

      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5 flex flex-wrap gap-4 justify-between">
        <div>
          <h2 className="text-2xl font-black text-white">{client.name}</h2>
          <div className="text-sm text-slate-400 mt-1 space-x-reverse space-x-3">
            {[client.contactName, client.phone, client.email, client.taxId && `ח.פ ${client.taxId}`, client.address].filter(Boolean).join(" · ") || "אין פרטי קשר עדיין"}
          </div>
          {client.notes && <p className="text-sm text-slate-300 mt-2 whitespace-pre-line">{client.notes}</p>}
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="text-left">
            <div className="text-xs text-slate-400">פתוח לגבייה</div>
            <div className="text-xl font-black text-white tabular-nums">{money(bal.open)}</div>
            <div className="text-xs text-slate-500 tabular-nums">שולם עד היום {money(bal.paid)}</div>
          </div>
          <div className="flex flex-wrap gap-2 justify-end">
            {client.phone && (
              <a href={`https://wa.me/${intlPhone(client.phone)}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold border border-white/10 text-slate-200 hover:bg-white/5">
                <MessageCircle className="w-4 h-4" /> WhatsApp
              </a>
            )}
            <Btn onClick={() => setEditing(true)}>
              <Pencil className="w-4 h-4" /> עריכה
            </Btn>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Btn kind="primary" onClick={() => setNewProject(true)}>
          <Plus className="w-4 h-4" /> פרויקט חדש
        </Btn>
        <Btn onClick={() => onRequest({ clientId: id, paymentIds: [], lines: [{ description: "", quantity: 1, unitPrice: 0 }] })}>
          <FileText className="w-4 h-4" /> דרישת תשלום ידנית
        </Btn>
      </div>

      {projects.length === 0 && <p className="text-sm text-slate-500">אין עדיין פרויקטים ללקוח הזה. הוסף פרויקט כדי להגדיר מחיר ותשלומים.</p>}
      {projects.map((p) => (
        <ProjectCard key={p.id} data={data} project={p} commit={commit} onRequest={onRequest} />
      ))}

      <PortalAccess client={client} />

      {docs.length > 0 && (
        <Panel title="דרישות תשלום ללקוח">
          <DocTable data={data} docs={docs} openDoc={openDoc} hideClient />
        </Panel>
      )}

      <div className="pt-4">
        <Btn
          kind="danger"
          onClick={async () => {
            if (!confirm(`למחוק את ${client.name} וכל הפרויקטים והתשלומים שלו? דרישות תשלום שכבר נשלחו יישארו.`)) return;
            const ok = await commit((d) => {
              d.clients = d.clients.filter((c) => c.id !== id);
              d.projects = d.projects.filter((p) => p.clientId !== id);
            });
            if (ok) {
              // The client's portal login goes with them.
              await fetch(`/api/admin/portal?clientId=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
              go({ name: "clients" });
            }
          }}
        >
          <Trash2 className="w-4 h-4" /> מחיקת לקוח
        </Btn>
      </div>

      {editing && (
        <ClientForm
          initial={client}
          onClose={() => setEditing(false)}
          onSave={async (fields) => {
            if (await commit((d) => Object.assign(d.clients.find((c) => c.id === id)!, fields))) setEditing(false);
          }}
        />
      )}
      {newProject && (
        <ProjectForm
          onClose={() => setNewProject(false)}
          onSave={async (project) => {
            if (await commit((d) => d.projects.push({ ...project, clientId: id }))) setNewProject(false);
          }}
        />
      )}
    </div>
  );
}

/* ───────────────────────── client portal access ───────────────────────── */

type PortalInfo = { clientId: string; username: string; enabled: boolean; updatedAt: string; lastLoginAt?: string };

function makePassword() {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

const PORTAL_ERRORS: Record<string, string> = {
  bad_username: "שם משתמש: 3–60 תווים באנגלית קטנה, ספרות או . _ - @",
  username_taken: "שם המשתמש הזה כבר תפוס אצל לקוח אחר.",
  weak_password: "הסיסמה צריכה לפחות 8 תווים.",
  unauthorized: "פג תוקף הכניסה. התחבר מחדש.",
};

const fmtWhen = (iso?: string) =>
  iso ? new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "";

/** Lets the admin give a client a username and password for the client portal (/portal). */
function PortalAccess({ client }: { client: Client }) {
  const [info, setInfo] = useState<PortalInfo | null | undefined>(undefined);
  const [form, setForm] = useState<null | "create" | "password">(null);
  const [shown, setShown] = useState<{ username: string; password: string } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/portal", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { ok?: boolean; accounts?: PortalInfo[] }) => alive && setInfo(j.ok ? j.accounts?.find((a) => a.clientId === client.id) || null : null))
      .catch(() => alive && setInfo(null));
    return () => {
      alive = false;
    };
  }, [client.id]);

  const send = async (body: Record<string, unknown>) => {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/portal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: client.id, ...body }) });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; account?: PortalInfo; error?: string };
      if (!j.ok || !j.account) {
        setErr(PORTAL_ERRORS[j.error || ""] || "השמירה נכשלה. נסה שוב.");
        return null;
      }
      setInfo(j.account);
      return j.account;
    } catch {
      setErr("אין חיבור. נסה שוב.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const portalUrl = typeof window !== "undefined" ? `${window.location.origin}/portal` : "https://3ai.co.il/portal";
  const message = shown
    ? `היי${client.contactName ? " " + client.contactName.split(" ")[0] : ""}, פתחנו לכם גישה לאזור הלקוחות של 3AI.\nשם תוכלו לראות את הפרויקטים, התשלומים ודרישות התשלום.\n\nכניסה: ${portalUrl}\nשם משתמש: ${shown.username}\nסיסמה: ${shown.password}`
    : "";

  return (
    <Panel
      title="גישה לאזור הלקוחות"
      action={info && <Chip tone={info.enabled ? "green" : "slate"}>{info.enabled ? "פעיל" : "כבוי"}</Chip>}
    >
      {info === undefined ? (
        <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
      ) : !info ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-400">ללקוח אין עדיין כניסה. אחרי שתפתח לו, הוא יראה ב-/portal רק את הפרויקטים, התשלומים ודרישות התשלום שלו.</p>
          <Btn kind="primary" onClick={() => setForm("create")}>
            <KeyRound className="w-4 h-4" /> פתיחת גישה
          </Btn>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-300 space-y-0.5">
            <div>
              שם משתמש: <span dir="ltr" className="font-mono text-white">{info.username}</span>
            </div>
            <div className="text-xs text-slate-500">{info.lastLoginAt ? `כניסה אחרונה: ${fmtWhen(info.lastLoginAt)}` : "עוד לא נכנס"}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => setForm("password")} disabled={busy}>
              <KeyRound className="w-4 h-4" /> סיסמה חדשה
            </Btn>
            <Btn kind={info.enabled ? "danger" : "primary"} disabled={busy} onClick={() => send({ enabled: !info.enabled })}>
              {info.enabled ? <><Ban className="w-4 h-4" /> כיבוי גישה</> : <><Check className="w-4 h-4" /> הפעלה מחדש</>}
            </Btn>
          </div>
        </div>
      )}
      {err && !form && <p className="text-sm text-red-300 mt-2" role="alert">{err}</p>}

      {form && (
        <PortalForm
          mode={form}
          client={client}
          current={info || undefined}
          busy={busy}
          err={err}
          onClose={() => {
            setForm(null);
            setErr("");
          }}
          onSave={async (username, password) => {
            const acc = await send(form === "create" ? { username, password, enabled: true } : { password });
            if (acc) {
              setForm(null);
              setShown({ username: acc.username, password });
            }
          }}
        />
      )}

      {shown && (
        <Modal title="פרטי הכניסה מוכנים" onClose={() => setShown(null)}>
          <div className="space-y-4">
            <p className="text-sm text-amber-200">שמור או שלח עכשיו: את הסיסמה לא נוכל להציג שוב (היא נשמרת מוצפנת). אפשר תמיד ליצור סיסמה חדשה.</p>
            <pre dir="rtl" className="whitespace-pre-wrap text-sm bg-white/5 border border-white/10 rounded-xl p-3 text-slate-100 font-sans">{message}</pre>
            <div className="flex flex-wrap gap-2 justify-end">
              <Btn onClick={() => navigator.clipboard.writeText(message).catch(() => {})}>
                <Copy className="w-4 h-4" /> העתקה
              </Btn>
              {client.phone && (
                <a
                  href={`https://wa.me/${intlPhone(client.phone)}?text=${encodeURIComponent(message)}`}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold bg-green-500/15 text-green-200 border border-green-500/30 hover:bg-green-500/25"
                >
                  <MessageCircle className="w-4 h-4" /> שליחה ב-WhatsApp
                </a>
              )}
              {client.email && (
                <a
                  href={`mailto:${client.email}?subject=${encodeURIComponent("הגישה שלך לאזור הלקוחות של 3AI")}&body=${encodeURIComponent(message)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold border border-white/10 text-slate-200 hover:bg-white/5"
                >
                  <Mail className="w-4 h-4" /> מייל
                </a>
              )}
            </div>
          </div>
        </Modal>
      )}
    </Panel>
  );
}

function PortalForm({
  mode,
  client,
  current,
  busy,
  err,
  onClose,
  onSave,
}: {
  mode: "create" | "password";
  client: Client;
  current?: PortalInfo;
  busy: boolean;
  err: string;
  onClose: () => void;
  onSave: (username: string, password: string) => void;
}) {
  const [username, setUsername] = useState(current?.username || client.email.trim().toLowerCase());
  const [password, setPassword] = useState(makePassword);
  return (
    <Modal title={mode === "create" ? `פתיחת גישה ל${client.name}` : "סיסמה חדשה"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(username.trim().toLowerCase(), password);
        }}
      >
        {mode === "create" ? (
          <Field label="שם משתמש" hint="באנגלית: למשל המייל של הלקוח או שם קצר (esheg, rnt)">
            <input value={username} onChange={(e) => setUsername(e.target.value)} dir="ltr" required autoCapitalize="none" spellCheck={false} className={inputCls} />
          </Field>
        ) : (
          <p className="text-sm text-slate-400">
            שם משתמש: <span dir="ltr" className="font-mono text-white">{current?.username}</span>. סיסמה חדשה תנתק את הלקוח מכל המכשירים עד שייכנס איתה.
          </p>
        )}
        <Field label="סיסמה" hint="נוצרה סיסמה חזקה אוטומטית. אפשר לשנות (לפחות 8 תווים).">
          <div className="flex gap-2">
            <input value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" required minLength={8} className={`${inputCls} font-mono`} />
            <Btn onClick={() => setPassword(makePassword())} title="סיסמה אחרת">
              <RefreshCw className="w-4 h-4" />
            </Btn>
          </div>
        </Field>
        {err && <p className="text-sm text-red-300" role="alert">{err}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Btn onClick={onClose}>ביטול</Btn>
          <Btn kind="primary" type="submit" disabled={busy}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === "create" ? "פתיחת גישה" : "שמירת סיסמה"}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

/* ───────────────────────── projects & payments ───────────────────────── */

function ProjectForm({ initial, onClose, onSave }: { initial?: Project; onClose: () => void; onSave: (p: Project) => void }) {
  const [name, setName] = useState(initial?.name || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [kind, setKind] = useState<ProjectKind>(initial?.kind || "one-time");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [startDate, setStartDate] = useState(initial?.startDate || today());
  const [status, setStatus] = useState(initial?.status || "active");
  const [schedule, setSchedule] = useState<ScheduleKind>("single");
  const [count, setCount] = useState("3");
  const [advancePct, setAdvancePct] = useState("50");

  const amount = parseAmount(price);
  const sched: ScheduleKind = kind === "retainer" ? "monthly" : schedule;
  const preview = useMemo(
    () => (initial || !amount ? [] : buildSchedule({ kind: sched, price: amount, startDate, count: Number(kind === "retainer" ? count || 12 : count), advancePct: Number(advancePct) })),
    [initial, amount, sched, startDate, count, advancePct, kind],
  );

  return (
    <Modal title={initial ? "עריכת פרויקט" : "פרויקט חדש"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onSave({
            id: initial?.id || newId(),
            clientId: initial?.clientId || "",
            name: name.trim(),
            description,
            kind,
            price: amount,
            startDate,
            status: status as Project["status"],
            payments: initial ? initial.payments : preview,
            createdAt: initial?.createdAt || new Date().toISOString(),
          });
        }}
      >
        <Field label="שם הפרויקט *">
          <input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} placeholder="למשל: בוט WhatsApp, אתר תדמית" autoFocus />
        </Field>
        <Field label="תיאור (לא חובה)">
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="סוג תשלום">
          {(
            [
              ["one-time", "מחיר לפרויקט", "סכום כולל, בתשלום אחד או כמה"],
              ["retainer", "ריטיינר חודשי", "סכום קבוע כל חודש"],
            ] as const
          ).map(([k, label, sub]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              disabled={Boolean(initial)}
              onClick={() => {
                setKind(k);
                setCount(k === "retainer" ? "12" : "3");
              }}
              className={`text-right rounded-xl border p-3 disabled:opacity-60 ${kind === k ? "border-cyan-400/60 bg-cyan-400/[0.08]" : "border-white/10 hover:border-white/20"}`}
            >
              <div className="font-bold text-white text-sm">{label}</div>
              <div className="text-xs text-slate-400">{sub}</div>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={kind === "retainer" ? "סכום חודשי (לפני מע״מ)" : "מחיר כולל (לפני מע״מ)"}>
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" dir="ltr" className={inputCls} placeholder="0" />
          </Field>
          <Field label={kind === "retainer" ? "חיוב ראשון" : "תאריך תחילה"}>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
          </Field>
        </div>

        {initial ? (
          <Field label="סטטוס">
            <select value={status} onChange={(e) => setStatus(e.target.value as Project["status"])} className={inputCls}>
              <option value="active">פעיל</option>
              <option value="paused">מושהה</option>
              <option value="done">הסתיים</option>
            </select>
          </Field>
        ) : (
          <div className="rounded-xl border border-white/10 p-3 space-y-3">
            <div className="text-sm font-bold text-white">חלוקת תשלומים</div>
            {kind === "one-time" ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["single", "תשלום אחד"],
                      ["installments", "תשלומים שווים"],
                      ["advance", "מקדמה + יתרה"],
                    ] as const
                  ).map(([k, label]) => (
                    <button key={k} type="button" onClick={() => setSchedule(k)} className={`px-3 py-1.5 rounded-lg text-sm border ${schedule === k ? "border-cyan-400/60 bg-cyan-400/10 text-white" : "border-white/10 text-slate-300"}`}>
                      {label}
                    </button>
                  ))}
                </div>
                {schedule === "installments" && (
                  <Field label="מספר תשלומים חודשיים">
                    <input value={count} onChange={(e) => setCount(e.target.value)} inputMode="numeric" dir="ltr" className={inputCls} />
                  </Field>
                )}
                {schedule === "advance" && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="מקדמה (%)">
                      <input value={advancePct} onChange={(e) => setAdvancePct(e.target.value)} inputMode="numeric" dir="ltr" className={inputCls} />
                    </Field>
                    <Field label="יתרה אחרי (חודשים)">
                      <input value={count} onChange={(e) => setCount(e.target.value)} inputMode="numeric" dir="ltr" className={inputCls} />
                    </Field>
                  </div>
                )}
              </>
            ) : (
              <Field label="כמה חודשים ליצור עכשיו" hint="אפשר להוסיף עוד חודשים מתי שרוצים.">
                <input value={count} onChange={(e) => setCount(e.target.value)} inputMode="numeric" dir="ltr" className={inputCls} />
              </Field>
            )}
            {preview.length > 0 && (
              <ul className="text-xs text-slate-300 max-h-36 overflow-y-auto divide-y divide-white/5">
                {preview.map((p) => (
                  <li key={p.id} className="flex justify-between py-1">
                    <span>
                      {p.label} · {fmtDay(p.dueDate)}
                    </span>
                    <span className="tabular-nums">{money(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Btn onClick={onClose}>ביטול</Btn>
          <Btn kind="primary" type="submit" disabled={!initial && !amount}>
            שמירה
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

function ProjectCard({ data, project, commit, onRequest }: { data: BillingData; project: Project; commit: Commit; onRequest: (d: DocDraft) => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [paying, setPaying] = useState<Payment | null>(null);
  const [editPay, setEditPay] = useState<Payment | "new" | null>(null);
  const vat = data.settings.vatRate;
  const payments = [...project.payments].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const paid = round2(payments.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0));
  const total = round2(payments.reduce((s, p) => s + p.amount, 0));
  const t = today();

  const patch = (paymentId: string, fn: (p: Payment) => void) =>
    commit((d) => {
      const p = d.projects.find((x) => x.id === project.id)?.payments.find((x) => x.id === paymentId);
      if (p) fn(p);
    });

  const statusChip = project.status === "active" ? <Chip tone="cyan">פעיל</Chip> : project.status === "paused" ? <Chip tone="amber">מושהה</Chip> : <Chip tone="slate">הסתיים</Chip>;

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-black text-white text-lg">{project.name}</h3>
            {statusChip}
            <Chip tone="slate">{project.kind === "retainer" ? `ריטיינר ${money(project.price)} לחודש` : `פרויקט ${money(project.price)}`}</Chip>
          </div>
          {project.description && <p className="text-sm text-slate-400 mt-1 whitespace-pre-line">{project.description}</p>}
        </div>
        <div className="flex gap-2">
          <Btn onClick={() => setEditing(true)} title="עריכת פרויקט">
            <Pencil className="w-4 h-4" />
          </Btn>
          <Btn
            kind="danger"
            title="מחיקת פרויקט"
            onClick={() => {
              if (confirm(`למחוק את הפרויקט "${project.name}" ואת התשלומים שלו?`)) commit((d) => void (d.projects = d.projects.filter((x) => x.id !== project.id)));
            }}
          >
            <Trash2 className="w-4 h-4" />
          </Btn>
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs text-slate-400 mb-1">
          <span>
            שולם {money(paid)} מתוך {money(total)}
          </span>
          <span>{total ? Math.round((paid / total) * 100) : 0}%</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/5">
          <div className="h-full rounded-full bg-green-400/80" style={{ width: `${total ? (paid / total) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-sm min-w-[560px]">
          <thead>
            <tr className="text-xs text-slate-500 text-right">
              <th className="w-8 py-1.5 px-1"></th>
              <th className="py-1.5 px-1 font-semibold">תשלום</th>
              <th className="py-1.5 px-1 font-semibold">תאריך</th>
              <th className="py-1.5 px-1 font-semibold text-left">סכום</th>
              <th className="py-1.5 px-1 font-semibold">סטטוס</th>
              <th className="py-1.5 px-1"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {payments.map((p) => (
              <tr key={p.id} className={p.status === "pending" && p.dueDate < t ? "bg-red-500/[0.04]" : ""}>
                <td className="py-2 px-1">
                  {p.status === "pending" && (
                    <input
                      type="checkbox"
                      aria-label={`בחירת ${p.label}`}
                      checked={selected.includes(p.id)}
                      onChange={(e) => setSelected(e.target.checked ? [...selected, p.id] : selected.filter((x) => x !== p.id))}
                      className="w-4 h-4 accent-cyan-400"
                    />
                  )}
                </td>
                <td className="py-2 px-1 text-white">
                  {p.label}
                  {p.docId && (
                    <span className="text-[11px] text-slate-500 mr-1">
                      · דרישה {data.docs.find((d) => d.id === p.docId)?.number ?? ""}
                    </span>
                  )}
                </td>
                <td className="py-2 px-1 text-slate-300 tabular-nums">{fmtDay(p.dueDate)}</td>
                <td className="py-2 px-1 text-left tabular-nums">
                  <div className="text-white">{money(p.amount)}</div>
                  {vat > 0 && <div className="text-[11px] text-slate-500">{money(withVat(p.amount, vat))} כולל מע״מ</div>}
                </td>
                <td className="py-2 px-1">
                  {paymentChip(p)}
                  {p.status === "paid" && (
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {fmtDay(p.paidAt || "")}
                      {p.method ? ` · ${p.method}` : ""}
                      {p.invoiceNo ? ` · חשבונית ${p.invoiceNo}` : ""}
                    </div>
                  )}
                </td>
                <td className="py-2 px-1">
                  <div className="flex gap-1 justify-end">
                    {p.status === "pending" ? (
                      <button onClick={() => setPaying(p)} className="px-2 py-1 rounded-lg text-xs font-semibold border border-green-500/30 text-green-300 hover:bg-green-500/10">
                        שולם
                      </button>
                    ) : (
                      <button
                        onClick={() => patch(p.id, (x) => Object.assign(x, { status: "pending", paidAt: undefined, method: undefined }))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
                        title="ביטול סימון תשלום"
                        aria-label="ביטול סימון תשלום"
                      >
                        <Undo2 className="w-4 h-4" />
                      </button>
                    )}
                    <button onClick={() => setEditPay(p)} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5" title="עריכה" aria-label="עריכת תשלום">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => confirm(`למחוק את "${p.label}"?`) && commit((d) => {
                        const pr = d.projects.find((x) => x.id === project.id);
                        if (pr) pr.payments = pr.payments.filter((x) => x.id !== p.id);
                      })}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-300 hover:bg-red-500/10"
                      title="מחיקה"
                      aria-label="מחיקת תשלום"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {payments.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-slate-500">
                  אין תשלומים בפרויקט.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-2">
        <Btn
          kind="primary"
          disabled={selected.length === 0}
          onClick={() => {
            const chosen = payments.filter((p) => selected.includes(p.id));
            const earliest = chosen.map((p) => p.dueDate).sort()[0] || t;
            onRequest({
              clientId: project.clientId,
              projectId: project.id,
              paymentIds: chosen.map((p) => p.id),
              lines: chosen.map((p) => ({ description: `${project.name} – ${p.label}`, quantity: 1, unitPrice: p.amount })),
              dueDate: earliest > t ? earliest : addDays(t, 7),
            });
            setSelected([]);
          }}
        >
          <FileText className="w-4 h-4" /> דרישת תשלום {selected.length ? `(${selected.length})` : ""}
        </Btn>
        <Btn onClick={() => setEditPay("new")}>
          <Plus className="w-4 h-4" /> תשלום
        </Btn>
        {project.kind === "retainer" && (
          <Btn
            onClick={() =>
              commit((d) => {
                const pr = d.projects.find((x) => x.id === project.id);
                if (!pr) return;
                const last = [...pr.payments].sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0];
                const start = last ? addMonths(last.dueDate, 1) : pr.startDate;
                const offset = pr.payments.length;
                const more = buildSchedule({ kind: "monthly", price: pr.price, startDate: start, count: 12, advancePct: 0 }).map((p, i) => ({ ...p, label: `חודש ${offset + i + 1}` }));
                pr.payments.push(...more);
              })
            }
          >
            <Plus className="w-4 h-4" /> עוד 12 חודשים
          </Btn>
        )}
      </div>

      {editing && (
        <ProjectForm
          initial={project}
          onClose={() => setEditing(false)}
          onSave={async (next) => {
            if (await commit((d) => Object.assign(d.projects.find((x) => x.id === project.id)!, { name: next.name, description: next.description, price: next.price, startDate: next.startDate, status: next.status })))
              setEditing(false);
          }}
        />
      )}
      {paying && (
        <PaidModal
          payment={paying}
          onClose={() => setPaying(null)}
          onSave={async (fields) => {
            if (await patch(paying.id, (p) => Object.assign(p, fields))) setPaying(null);
          }}
        />
      )}
      {editPay && (
        <PaymentForm
          initial={editPay === "new" ? undefined : editPay}
          onClose={() => setEditPay(null)}
          onSave={async (fields) => {
            const ok =
              editPay === "new"
                ? await commit((d) => d.projects.find((x) => x.id === project.id)?.payments.push({ id: newId(), status: "pending", ...fields }))
                : await patch(editPay.id, (p) => Object.assign(p, fields));
            if (ok) setEditPay(null);
          }}
        />
      )}
    </div>
  );
}

function PaymentForm({ initial, onClose, onSave }: { initial?: Payment; onClose: () => void; onSave: (f: Pick<Payment, "label" | "amount" | "dueDate">) => void }) {
  const [label, setLabel] = useState(initial?.label || "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [dueDate, setDueDate] = useState(initial?.dueDate || today());
  return (
    <Modal title={initial ? "עריכת תשלום" : "תשלום חדש"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ label: label.trim() || "תשלום", amount: parseAmount(amount), dueDate });
        }}
      >
        <Field label="תיאור">
          <input value={label} onChange={(e) => setLabel(e.target.value)} className={inputCls} placeholder="למשל: שלב 2, תוספת עבודה" autoFocus />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="סכום (לפני מע״מ)">
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" dir="ltr" required className={inputCls} />
          </Field>
          <Field label="לתשלום עד">
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Btn onClick={onClose}>ביטול</Btn>
          <Btn kind="primary" type="submit" disabled={!parseAmount(amount)}>
            שמירה
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

function PaidModal({ payment, onClose, onSave }: { payment: Payment; onClose: () => void; onSave: (f: Partial<Payment>) => void }) {
  const [paidAt, setPaidAt] = useState(today());
  const [method, setMethod] = useState(METHODS[0]);
  const [invoiceNo, setInvoiceNo] = useState(payment.invoiceNo || "");
  return (
    <Modal title={`סימון כשולם: ${payment.label} (${money(payment.amount)})`} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ status: "paid", paidAt, method, invoiceNo: invoiceNo.trim() || undefined });
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="תאריך תשלום">
            <input type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className={inputCls} />
          </Field>
          <Field label="אמצעי תשלום">
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="מספר חשבונית מס / קבלה (לא חובה)" hint="המספר מתוכנת הנהלת החשבונות שבה הפקת את החשבונית.">
          <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} dir="ltr" className={inputCls} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Btn onClick={onClose}>ביטול</Btn>
          <Btn kind="primary" type="submit">
            <Check className="w-4 h-4" /> שולם
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

/* ───────────────────────── documents ───────────────────────── */

type DocDraft = { clientId: string; projectId?: string; paymentIds: string[]; lines: DocLine[]; dueDate?: string };

function DocEditor({ data, draft, onClose, onCreate }: { data: BillingData; draft: DocDraft; onClose: () => void; onCreate: (d: BillingDoc) => void }) {
  const [clientId, setClientId] = useState(draft.clientId || data.clients[0]?.id || "");
  const [lines, setLines] = useState(draft.lines.map((l) => ({ description: l.description, quantity: String(l.quantity), unitPrice: String(l.unitPrice) })));
  const [dueDate, setDueDate] = useState(draft.dueDate || addDays(today(), 7));
  const [notes, setNotes] = useState("");
  const [vatRate, setVatRate] = useState(String(data.settings.vatRate));
  const fixedClient = draft.paymentIds.length > 0;

  const parsed: DocLine[] = lines.map((l) => ({ description: l.description.trim(), quantity: parseAmount(l.quantity) || 0, unitPrice: parseAmount(l.unitPrice) }));
  const totals = docTotals({ lines: parsed, vatRate: parseAmount(vatRate) });
  const valid = clientId && parsed.some((l) => l.description && l.quantity && l.unitPrice);
  const setLine = (i: number, k: "description" | "quantity" | "unitPrice", v: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  return (
    <Modal title="דרישת תשלום חדשה" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const client = data.clients.find((c) => c.id === clientId);
          if (!valid || !client) return;
          onCreate({
            id: newId(),
            number: data.nextDocNumber,
            clientId,
            projectId: draft.projectId,
            paymentIds: draft.paymentIds,
            lines: parsed.filter((l) => l.description && l.quantity),
            vatRate: parseAmount(vatRate),
            issuedAt: today(),
            dueDate,
            notes: notes.trim(),
            token: newToken(),
            clientSnapshot: { name: client.name, contactName: client.contactName, phone: client.phone, email: client.email, taxId: client.taxId, address: client.address },
            businessSnapshot: { ...data.settings },
          });
        }}
      >
        <Field label="לקוח">
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} disabled={fixedClient} className={inputCls}>
            {data.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="space-y-2">
          <div className="text-sm text-slate-300">שורות</div>
          {lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_4rem_6rem_auto] gap-2 items-center">
              <input value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} placeholder="תיאור" className={inputCls} aria-label="תיאור" />
              <input value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} inputMode="decimal" dir="ltr" className={inputCls} aria-label="כמות" />
              <input value={l.unitPrice} onChange={(e) => setLine(i, "unitPrice", e.target.value)} inputMode="decimal" dir="ltr" placeholder="מחיר" className={inputCls} aria-label="מחיר ליחידה" />
              <button type="button" onClick={() => setLines(lines.filter((_, j) => j !== i))} disabled={lines.length === 1} className="p-2 text-slate-400 hover:text-red-300 disabled:opacity-30" aria-label="הסרת שורה">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setLines([...lines, { description: "", quantity: "1", unitPrice: "" }])} className="text-sm text-cyan-300 hover:text-cyan-200 flex items-center gap-1">
            <Plus className="w-4 h-4" /> שורה
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="לתשלום עד">
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
          </Field>
          <Field label="מע״מ (%)">
            <input value={vatRate} onChange={(e) => setVatRate(e.target.value)} inputMode="decimal" dir="ltr" className={inputCls} />
          </Field>
        </div>
        <Field label="הערות במסמך (לא חובה)">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputCls} />
        </Field>
        <div className="rounded-xl bg-white/5 p-3 text-sm space-y-1">
          <div className="flex justify-between text-slate-300">
            <span>לפני מע״מ</span>
            <span className="tabular-nums">{money(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>מע״מ</span>
            <span className="tabular-nums">{money(totals.vat)}</span>
          </div>
          <div className="flex justify-between font-black text-white">
            <span>סה״כ לתשלום</span>
            <span className="tabular-nums">{money(totals.total)}</span>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Btn onClick={onClose}>ביטול</Btn>
          <Btn kind="primary" type="submit" disabled={!valid}>
            <FileText className="w-4 h-4" /> הפקת מסמך מס׳ {data.nextDocNumber}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

function DocTable({ data, docs, openDoc, hideClient }: { data: BillingData; docs: BillingDoc[]; openDoc: (id: string) => void; hideClient?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm min-w-[480px]">
        <thead>
          <tr className="text-xs text-slate-500 text-right">
            <th className="py-1.5 px-2 font-semibold">מס׳</th>
            <th className="py-1.5 px-2 font-semibold">תאריך</th>
            {!hideClient && <th className="py-1.5 px-2 font-semibold">לקוח</th>}
            <th className="py-1.5 px-2 font-semibold text-left">סה״כ</th>
            <th className="py-1.5 px-2 font-semibold">סטטוס</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {docs.map((d) => {
            const s = docStatus(data, d);
            return (
              <tr key={d.id} onClick={() => openDoc(d.id)} className="cursor-pointer hover:bg-white/[0.03]">
                <td className="py-2.5 px-2 text-white font-semibold">
                  <button onClick={() => openDoc(d.id)} className="hover:text-cyan-300">
                    {d.number}
                  </button>
                </td>
                <td className="py-2.5 px-2 text-slate-300 tabular-nums">{fmtDay(d.issuedAt)}</td>
                {!hideClient && <td className="py-2.5 px-2 text-slate-200">{d.clientSnapshot.name}</td>}
                <td className="py-2.5 px-2 text-left text-white tabular-nums">{money(docTotals(d).total)}</td>
                <td className="py-2.5 px-2">
                  {s === "paid" ? <Chip tone="green">שולם</Chip> : s === "overdue" ? <Chip tone="red">באיחור</Chip> : s === "canceled" ? <Chip tone="slate">בוטל</Chip> : <Chip tone="amber">ממתין</Chip>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function DocsList({ data, openDoc, onNew }: { data: BillingData; openDoc: (id: string) => void; onNew: () => void }) {
  const [filter, setFilter] = useState<"all" | "open" | "overdue" | "paid">("all");
  const docs = [...data.docs]
    .sort((a, b) => b.number - a.number)
    .filter((d) => {
      if (filter === "all") return true;
      const s = docStatus(data, d);
      return filter === "open" ? s === "open" || s === "overdue" : s === filter;
    });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex gap-1 bg-white/5 rounded-xl p-1">
          {(
            [
              ["all", "הכל"],
              ["open", "פתוחות"],
              ["overdue", "באיחור"],
              ["paid", "שולמו"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${filter === k ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"}`}>
              {label}
            </button>
          ))}
        </div>
        <Btn kind="primary" onClick={onNew} disabled={data.clients.length === 0}>
          <Plus className="w-4 h-4" /> דרישת תשלום
        </Btn>
      </div>
      <Panel title={`${docs.length} מסמכים`}>
        {docs.length ? <DocTable data={data} docs={docs} openDoc={openDoc} /> : <p className="text-sm text-slate-500 py-6 text-center">אין מסמכים עדיין. מפיקים דרישת תשלום מתוך תשלום של פרויקט, או כאן ידנית.</p>}
      </Panel>
    </div>
  );
}

function DocModal({ data, doc, emailEnabled, commit, onClose }: { data: BillingData; doc: BillingDoc; emailEnabled: boolean; commit: Commit; onClose: () => void }) {
  const [busy, setBusy] = useState<"" | "pdf" | "share" | "email">("");
  const [msg, setMsg] = useState("");
  const [emailTo, setEmailTo] = useState(doc.clientSnapshot.email || data.clients.find((c) => c.id === doc.clientId)?.email || "");
  const [showEmail, setShowEmail] = useState(false);
  const link = typeof window !== "undefined" ? `${window.location.origin}/d/${doc.token}` : "";
  const total = money(docTotals(doc).total);
  const name = pdfFileName(doc.number);
  const text = `שלום ${doc.clientSnapshot.contactName || doc.clientSnapshot.name}, מצורפת דרישת תשלום מס׳ ${doc.number} על סך ${total}, לתשלום עד ${fmtDay(doc.dueDate)}.`;
  const phone = doc.clientSnapshot.phone || data.clients.find((c) => c.id === doc.clientId)?.phone || "";
  const status = docStatus(data, doc);

  const makePdf = async () => {
    const el = document.getElementById("doc-preview");
    if (!el) throw new Error("no element");
    return docToPdf(el);
  };

  const run = async (kind: "pdf" | "share" | "email", fn: () => Promise<void>) => {
    setBusy(kind);
    setMsg("");
    try {
      await fn();
    } catch {
      setMsg("משהו השתבש. נסה שוב.");
    } finally {
      setBusy("");
    }
  };

  return (
    <Modal title={`דרישת תשלום מס׳ ${doc.number} · ${doc.clientSnapshot.name}`} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Btn kind="primary" disabled={!!busy} onClick={() => run("pdf", async () => downloadBlob(await makePdf(), name))}>
            {busy === "pdf" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} הורדת PDF
          </Btn>
          <Btn
            disabled={!!busy}
            onClick={() =>
              run("share", async () => {
                const ok = await sharePdf(await makePdf(), name, `${text}\n${link}`);
                if (!ok) setMsg("שיתוף קובץ עובד מהטלפון. מהמחשב: הורד PDF או שלח בוואטסאפ עם קישור.");
              })
            }
            title="שליחת הקובץ מהטלפון (WhatsApp, מייל…)"
          >
            {busy === "share" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />} שיתוף הקובץ
          </Btn>
          <a
            href={`https://wa.me/${phone ? intlPhone(phone) : ""}?text=${encodeURIComponent(`${text}\nלצפייה והורדה: ${link}`)}`}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold border border-green-500/30 text-green-300 hover:bg-green-500/10"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp עם קישור
          </a>
          <Btn onClick={() => setShowEmail((v) => !v)} title={emailEnabled ? "שליחה במייל עם PDF מצורף" : "צריך להגדיר שליחת מיילים"}>
            <Mail className="w-4 h-4" /> מייל
          </Btn>
          <Btn
            onClick={async () => {
              await navigator.clipboard.writeText(link).catch(() => {});
              setMsg("הקישור הועתק.");
            }}
          >
            <Copy className="w-4 h-4" /> העתקת קישור
          </Btn>
          <a href={link} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold border border-white/10 text-slate-200 hover:bg-white/5">
            <ExternalLink className="w-4 h-4" /> פתיחה
          </a>
        </div>

        {showEmail &&
          (emailEnabled ? (
            <div className="flex flex-wrap gap-2 items-end rounded-xl border border-white/10 p-3">
              <div className="flex-1 min-w-[14rem]">
                <Field label="שליחה לכתובת">
                  <input value={emailTo} onChange={(e) => setEmailTo(e.target.value)} type="email" dir="ltr" className={inputCls} />
                </Field>
              </div>
              <Btn
                kind="primary"
                disabled={!!busy || !emailTo}
                onClick={() =>
                  run("email", async () => {
                    const pdf = await blobToBase64(await makePdf());
                    const res = await fetch("/api/admin/billing/send", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ docId: doc.id, to: emailTo, pdf }),
                    });
                    const j = (await res.json().catch(() => ({}))) as { ok?: boolean };
                    setMsg(j.ok ? `נשלח ל-${emailTo} ✓` : "השליחה נכשלה. בדוק את הכתובת ונסה שוב.");
                  })
                }
              >
                {busy === "email" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />} שליחה
              </Btn>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3 text-sm text-amber-100">
              שליחה במייל ישירות מהמערכת עוד לא מחוברת (צריך חשבון Resend ודומיין מאומת). בינתיים: <b>שיתוף הקובץ</b> מהטלפון פותח את המייל עם ה-PDF מצורף, או הורד PDF וצרף אותו.
            </div>
          ))}

        {msg && <p className="text-sm text-cyan-200">{msg}</p>}
        {status === "canceled" && <p className="text-sm text-amber-200">המסמך בוטל והקישור שלו כבר לא פעיל.</p>}

        <div className="rounded-xl bg-slate-200 p-2 sm:p-4 overflow-x-auto">
          <div className="min-w-[640px]">
            <DocView doc={doc} id="doc-preview" />
          </div>
        </div>

        <div className="flex justify-between items-center gap-2 flex-wrap">
          <p className="text-xs text-slate-500">זו דרישת תשלום, לא חשבונית מס. את החשבונית מפיקים בתוכנת הנהלת החשבונות כשהתשלום מתקבל, ורושמים את המספר שלה כשמסמנים &quot;שולם&quot;.</p>
          {!doc.canceled ? (
            <Btn
              kind="danger"
              onClick={() =>
                confirm("לבטל את המסמך? הקישור שנשלח ללקוח יפסיק לעבוד.") &&
                commit((d) => {
                  const x = d.docs.find((y) => y.id === doc.id);
                  if (x) x.canceled = true;
                  for (const pr of d.projects) for (const p of pr.payments) if (p.docId === doc.id) p.docId = undefined;
                })
              }
            >
              <Ban className="w-4 h-4" /> ביטול מסמך
            </Btn>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

/* ───────────────────────── settings ───────────────────────── */

function SettingsView({ data, commit, emailEnabled }: { data: BillingData; commit: Commit; emailEnabled: boolean }) {
  const [s, setS] = useState<BusinessSettings>(data.settings);
  const [nextNumber, setNextNumber] = useState(String(data.nextDocNumber));
  const [done, setDone] = useState(false);
  const set = (k: keyof BusinessSettings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setDone(false);
    setS({ ...s, [k]: k === "vatRate" ? parseAmount(e.target.value) : e.target.value });
  };
  return (
    <form
      className="space-y-5 max-w-2xl"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await commit((d) => {
          d.settings = s;
          const n = Math.floor(parseAmount(nextNumber));
          if (n > 0) d.nextDocNumber = n;
        });
        setDone(ok);
      }}
    >
      <Panel title="פרטי העסק (מופיעים על כל מסמך)">
        <div className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="שם העסק">
              <input value={s.businessName} onChange={set("businessName")} className={inputCls} />
            </Field>
            <Field label="ע.מ / ח.פ">
              <input value={s.taxId} onChange={set("taxId")} dir="ltr" className={inputCls} />
            </Field>
            <Field label="טלפון">
              <input value={s.phone} onChange={set("phone")} dir="ltr" className={inputCls} />
            </Field>
            <Field label="אימייל">
              <input value={s.email} onChange={set("email")} type="email" dir="ltr" className={inputCls} />
            </Field>
            <Field label="אתר">
              <input value={s.website} onChange={set("website")} dir="ltr" className={inputCls} />
            </Field>
            <Field label="מע״מ (%)" hint="18 לעוסק מורשה, 0 לעוסק פטור.">
              <input value={String(s.vatRate)} onChange={set("vatRate")} inputMode="decimal" dir="ltr" className={inputCls} />
            </Field>
          </div>
          <Field label="כתובת">
            <input value={s.address} onChange={set("address")} className={inputCls} />
          </Field>
          <Field label="פרטים לתשלום" hint="בנק, סניף וחשבון, ביט / פייבוקס, או קישור לתשלום באשראי.">
            <textarea value={s.paymentInfo} onChange={set("paymentInfo")} rows={3} className={inputCls} />
          </Field>
          <Field label="שורת סיום במסמך">
            <input value={s.footerNote} onChange={set("footerNote")} className={inputCls} />
          </Field>
          <Field label="המספר הבא לדרישת תשלום">
            <input value={nextNumber} onChange={(e) => setNextNumber(e.target.value)} inputMode="numeric" dir="ltr" className={`${inputCls} max-w-[10rem]`} />
          </Field>
        </div>
      </Panel>
      <div className="flex items-center gap-3">
        <Btn kind="primary" type="submit">
          שמירה
        </Btn>
        {done && <span className="text-sm text-green-300">נשמר ✓</span>}
      </div>

      <Panel title="חשוב לדעת">
        <ul className="text-sm text-slate-300 space-y-2 list-disc pr-5">
          <li>
            המערכת מפיקה <b>דרישות תשלום</b>. חשבונית מס וקבלה חוקיות מפיקים בתוכנה רשומה ברשות המסים (למשל חשבונית ירוקה / Morning, iCount, EZcount), כולל מספר הקצאה כשנדרש.
            כשמסמנים תשלום כ&quot;שולם&quot; אפשר לרשום את מספר החשבונית משם.
          </li>
          <li>
            שליחה במייל ישירות מהמערכת: {emailEnabled ? <span className="text-green-300">מחוברת ✓</span> : <span className="text-amber-200">לא מחוברת. צריך RESEND_API_KEY ו-BILLING_FROM_EMAIL בהגדרות הפרויקט ב-Vercel.</span>}
          </li>
          <li>כל מסמך שומר את פרטי העסק והלקוח כפי שהיו ביום ההפקה, כך ששינוי כאן לא משנה מסמכים שכבר נשלחו.</li>
        </ul>
      </Panel>
    </form>
  );
}
