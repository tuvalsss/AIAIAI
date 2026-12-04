/**
 * Clients, projects, payments and payment-request documents.
 * Shared by the admin UI (browser) and the API (server); no Node-only imports.
 *
 * Amounts are stored before VAT, in whole shekels or agorot-precision numbers.
 * Dates are calendar days "YYYY-MM-DD" in Israel time.
 */

export type Client = {
  id: string;
  name: string;
  contactName: string;
  phone: string;
  email: string;
  taxId: string;
  address: string;
  notes: string;
  createdAt: string;
};

export type PaymentStatus = "pending" | "paid";

export type Payment = {
  id: string;
  label: string;
  /** Before VAT. */
  amount: number;
  dueDate: string;
  status: PaymentStatus;
  paidAt?: string;
  method?: string;
  /** Number of the tax invoice / receipt issued in the accounting software, if any. */
  invoiceNo?: string;
  /** Payment-request document that asked for this payment. */
  docId?: string;
};

export type ProjectKind = "one-time" | "retainer";
export type ProjectStatus = "active" | "paused" | "done";

export type Project = {
  id: string;
  clientId: string;
  name: string;
  description: string;
  kind: ProjectKind;
  /** One-time: total price. Retainer: monthly fee. Before VAT. */
  price: number;
  startDate: string;
  status: ProjectStatus;
  payments: Payment[];
  createdAt: string;
};

export type DocLine = { description: string; quantity: number; unitPrice: number };

export type BillingDoc = {
  id: string;
  number: number;
  clientId: string;
  projectId?: string;
  paymentIds: string[];
  lines: DocLine[];
  vatRate: number;
  issuedAt: string;
  dueDate: string;
  notes: string;
  /** Secret part of the public link /d/<token>. */
  token: string;
  /** Snapshot of the client and business at issue time, so the document never changes later. */
  clientSnapshot: Pick<Client, "name" | "contactName" | "phone" | "email" | "taxId" | "address">;
  businessSnapshot: BusinessSettings;
  canceled?: boolean;
};

export type BusinessSettings = {
  businessName: string;
  taxId: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  /** Bank details / payment methods text shown on documents. */
  paymentInfo: string;
  /** 18 for an authorised dealer (עוסק מורשה), 0 for an exempt dealer (עוסק פטור). */
  vatRate: number;
  footerNote: string;
};

export type BillingData = {
  version: 1;
  rev: number;
  settings: BusinessSettings;
  nextDocNumber: number;
  clients: Client[];
  projects: Project[];
  docs: BillingDoc[];
};

export const DEFAULT_SETTINGS: BusinessSettings = {
  businessName: "3AI",
  taxId: "",
  address: "",
  phone: "050-869-9828",
  email: "",
  website: "3ai.co.il",
  paymentInfo: "",
  vatRate: 18,
  footerNote: "תודה שבחרתם ב-3AI!",
};

/* ───────── helpers ───────── */

export const TZ = "Asia/Jerusalem";

export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function addMonths(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export function addDays(day: string, days: number): string {
  const t = new Date(day + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

export const money = (n: number) =>
  "₪" + new Intl.NumberFormat("he-IL", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Math.round(n * 100) / 100);

export const fmtDay = (day: string) => {
  if (!day) return "";
  const [y, m, d] = day.split("-");
  return `${d}/${m}/${y}`;
};

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function docTotals(doc: Pick<BillingDoc, "lines" | "vatRate">) {
  const subtotal = round2(doc.lines.reduce((s, l) => s + l.quantity * l.unitPrice, 0));
  const vat = round2((subtotal * doc.vatRate) / 100);
  return { subtotal, vat, total: round2(subtotal + vat) };
}

export const withVat = (amount: number, vatRate: number) => round2(amount * (1 + vatRate / 100));

export function newId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function newToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* ───────── payment schedules ───────── */

export type ScheduleKind = "single" | "installments" | "advance" | "monthly";

/**
 * Builds the payment list for a new project.
 *  - single: one payment of the full price on the start date
 *  - installments: price split into `count` equal monthly payments
 *  - advance: `advancePct`% on the start date, the rest `count` months later
 *  - monthly (retainer): `count` monthly payments of `price` each
 */
export function buildSchedule(opts: {
  kind: ScheduleKind;
  price: number;
  startDate: string;
  count: number;
  advancePct: number;
}): Payment[] {
  const { kind, price, startDate } = opts;
  const count = Math.max(1, Math.min(60, Math.floor(opts.count) || 1));
  const p = (label: string, amount: number, dueDate: string): Payment => ({ id: newId(), label, amount: round2(amount), dueDate, status: "pending" });
  if (kind === "single") return [p("תשלום מלא", price, startDate)];
  if (kind === "advance") {
    const pct = Math.max(1, Math.min(99, opts.advancePct || 50));
    const first = round2((price * pct) / 100);
    return [p(`מקדמה ${pct}%`, first, startDate), p("יתרה בסיום", price - first, addMonths(startDate, count))];
  }
  if (kind === "monthly") {
    return Array.from({ length: count }, (_, i) => p(`חודש ${i + 1}`, price, addMonths(startDate, i)));
  }
  // installments: equal parts, the last one absorbs rounding
  const part = Math.floor((price / count) * 100) / 100;
  return Array.from({ length: count }, (_, i) =>
    p(`תשלום ${i + 1} מתוך ${count}`, i === count - 1 ? price - part * (count - 1) : part, addMonths(startDate, i)),
  );
}

/* ───────── summaries ───────── */

export type FlatPayment = Payment & { project: Project; client?: Client };

export function allPayments(data: BillingData): FlatPayment[] {
  const byId = new Map(data.clients.map((c) => [c.id, c]));
  return data.projects.flatMap((project) => project.payments.map((p) => ({ ...p, project, client: byId.get(project.clientId) })));
}

export function clientBalance(data: BillingData, clientId: string) {
  let open = 0;
  let paid = 0;
  for (const pr of data.projects) {
    if (pr.clientId !== clientId) continue;
    for (const p of pr.payments) {
      if (p.status === "paid") paid += p.amount;
      else open += p.amount;
    }
  }
  return { open: round2(open), paid: round2(paid) };
}

export function docStatus(data: BillingData, doc: BillingDoc): "canceled" | "paid" | "open" | "overdue" {
  if (doc.canceled) return "canceled";
  const payments = allPayments(data).filter((p) => doc.paymentIds.includes(p.id));
  if (payments.length && payments.every((p) => p.status === "paid")) return "paid";
  return doc.dueDate < today() ? "overdue" : "open";
}

/* ───────── validation (server side; also safe in the browser) ───────── */

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown, min = -1e9, max = 1e9) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0;
};
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : today());
const idOf = (v: unknown) => (typeof v === "string" && /^[a-z0-9]{4,24}$/i.test(v) ? v : newId());
const arr = <T>(v: unknown, max: number, f: (x: Record<string, unknown>) => T): T[] =>
  Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === "object").map((x) => f(x as Record<string, unknown>)) : [];

function cleanSettings(s: Record<string, unknown> | undefined): BusinessSettings {
  const o = s || {};
  return {
    businessName: str(o.businessName, 120) || DEFAULT_SETTINGS.businessName,
    taxId: str(o.taxId, 30),
    address: str(o.address, 200),
    phone: str(o.phone, 40),
    email: str(o.email, 120),
    website: str(o.website, 120),
    paymentInfo: str(o.paymentInfo, 600),
    vatRate: num(o.vatRate ?? DEFAULT_SETTINGS.vatRate, 0, 50),
    footerNote: str(o.footerNote, 300),
  };
}

function cleanClientFields(o: Record<string, unknown>) {
  return {
    name: str(o.name, 120),
    contactName: str(o.contactName, 120),
    phone: str(o.phone, 40),
    email: str(o.email, 120),
    taxId: str(o.taxId, 30),
    address: str(o.address, 200),
  };
}

export function cleanData(input: unknown): BillingData {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const clients = arr(o.clients, 500, (c) => ({
    id: idOf(c.id),
    ...cleanClientFields(c),
    notes: str(c.notes, 2000),
    createdAt: str(c.createdAt, 40) || new Date().toISOString(),
  })).filter((c) => c.name);
  const clientIds = new Set(clients.map((c) => c.id));
  const projects = arr(o.projects, 2000, (p) => ({
    id: idOf(p.id),
    clientId: str(p.clientId, 24),
    name: str(p.name, 160),
    description: str(p.description, 2000),
    kind: (p.kind === "retainer" ? "retainer" : "one-time") as ProjectKind,
    price: num(p.price, 0),
    startDate: day(p.startDate),
    status: (p.status === "paused" || p.status === "done" ? p.status : "active") as ProjectStatus,
    payments: arr(p.payments, 240, (x) => ({
      id: idOf(x.id),
      label: str(x.label, 120),
      amount: num(x.amount),
      dueDate: day(x.dueDate),
      status: (x.status === "paid" ? "paid" : "pending") as PaymentStatus,
      paidAt: x.status === "paid" ? day(x.paidAt) : undefined,
      method: str(x.method, 60) || undefined,
      invoiceNo: str(x.invoiceNo, 60) || undefined,
      docId: str(x.docId, 24) || undefined,
    })),
    createdAt: str(p.createdAt, 40) || new Date().toISOString(),
  })).filter((p) => p.name && clientIds.has(p.clientId));
  const docs = arr(o.docs, 5000, (d) => ({
    id: idOf(d.id),
    number: Math.floor(num(d.number, 1, 1e9)),
    clientId: str(d.clientId, 24),
    projectId: str(d.projectId, 24) || undefined,
    paymentIds: Array.isArray(d.paymentIds) ? d.paymentIds.slice(0, 240).map((x) => str(x, 24)).filter(Boolean) : [],
    lines: arr(d.lines, 50, (l) => ({ description: str(l.description, 300), quantity: num(l.quantity, 0, 1e6), unitPrice: num(l.unitPrice) })),
    vatRate: num(d.vatRate, 0, 50),
    issuedAt: day(d.issuedAt),
    dueDate: day(d.dueDate),
    notes: str(d.notes, 1000),
    token: typeof d.token === "string" && /^[A-Za-z0-9_-]{20,40}$/.test(d.token) ? d.token : newToken(),
    clientSnapshot: cleanClientFields((d.clientSnapshot as Record<string, unknown>) || {}),
    businessSnapshot: cleanSettings(d.businessSnapshot as Record<string, unknown>),
    canceled: d.canceled === true || undefined,
  }));
  const maxNumber = docs.reduce((m, d) => Math.max(m, d.number), 0);
  return {
    version: 1,
    rev: Math.floor(num(o.rev, 0)),
    settings: cleanSettings(o.settings as Record<string, unknown>),
    nextDocNumber: Math.max(Math.floor(num(o.nextDocNumber, 1, 1e9)) || 1001, maxNumber + 1),
    clients,
    projects,
    docs,
  };
}

/** The clients we already work with; added the first time the store is opened. */
export function seedData(): BillingData {
  const now = new Date().toISOString();
  const c = (name: string, extra: Partial<Client> = {}): Client => ({
    id: newId(),
    name,
    contactName: "",
    phone: "",
    email: "",
    taxId: "",
    address: "",
    notes: "",
    createdAt: now,
    ...extra,
  });
  return {
    version: 1,
    rev: 0,
    settings: { ...DEFAULT_SETTINGS },
    nextDocNumber: 1001,
    clients: [
      c("א.ש.ג מערכות ממוחשבות בע\"מ", { address: "הר סיני 1, תל אביב", notes: "eshegsys.co.il" }),
      c("RNT Games", { notes: "rntgames.com" }),
      c("יצחקי גרופ", { notes: "שרת MCP" }),
      c("אילן בר חנין", { notes: "שרת MCP" }),
    ],
    projects: [],
    docs: [],
  };
}
