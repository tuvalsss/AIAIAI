import { docStatus, docTotals, round2, withVat, type BillingData } from "@/lib/billing";

/**
 * What one client sees in the portal: only their own projects, payments and
 * payment requests. Internal fields (notes, other clients, ids of anything
 * else) are left out on purpose.
 */
export type PortalView = {
  client: { name: string; contactName: string };
  business: { businessName: string; phone: string; email: string; website: string; paymentInfo: string; vatRate: number };
  projects: {
    name: string;
    description: string;
    kind: "one-time" | "retainer";
    price: number;
    startDate: string;
    status: "active" | "paused" | "done";
    payments: { label: string; amount: number; amountWithVat: number; dueDate: string; status: "pending" | "paid"; paidAt?: string; invoiceNo?: string }[];
  }[];
  docs: { number: number; issuedAt: string; dueDate: string; total: number; status: "paid" | "open" | "overdue"; token: string }[];
  totals: { paid: number; open: number; overdue: number; next?: { label: string; project: string; dueDate: string; amount: number } };
};

export function buildPortalView(data: BillingData, clientId: string, todayStr: string): PortalView | null {
  const client = data.clients.find((c) => c.id === clientId);
  if (!client) return null;
  const vat = data.settings.vatRate;
  const projects = data.projects
    .filter((p) => p.clientId === clientId)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))
    .map((p) => ({
      name: p.name,
      description: p.description,
      kind: p.kind,
      price: p.price,
      startDate: p.startDate,
      status: p.status,
      payments: [...p.payments]
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .map((x) => ({
          label: x.label,
          amount: x.amount,
          amountWithVat: withVat(x.amount, vat),
          dueDate: x.dueDate,
          status: x.status,
          paidAt: x.paidAt,
          invoiceNo: x.invoiceNo,
        })),
    }));

  let paid = 0;
  let open = 0;
  let overdue = 0;
  let next: PortalView["totals"]["next"];
  for (const p of projects)
    for (const x of p.payments) {
      if (x.status === "paid") paid += x.amountWithVat;
      else {
        open += x.amountWithVat;
        if (x.dueDate < todayStr) overdue += x.amountWithVat;
        else if (!next || x.dueDate < next.dueDate) next = { label: x.label, project: p.name, dueDate: x.dueDate, amount: x.amountWithVat };
      }
    }

  const docs = data.docs
    .filter((d) => d.clientId === clientId && !d.canceled)
    .sort((a, b) => b.number - a.number)
    .map((d) => ({
      number: d.number,
      issuedAt: d.issuedAt,
      dueDate: d.dueDate,
      total: docTotals(d).total,
      status: docStatus(data, d) as "paid" | "open" | "overdue",
      token: d.token,
    }));

  const s = data.settings;
  return {
    client: { name: client.name, contactName: client.contactName },
    business: { businessName: s.businessName, phone: s.phone, email: s.email, website: s.website, paymentInfo: s.paymentInfo, vatRate: vat },
    projects,
    docs,
    totals: { paid: round2(paid), open: round2(open), overdue: round2(overdue), next },
  };
}
