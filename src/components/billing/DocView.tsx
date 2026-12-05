import { docTotals, fmtDay, money, type BillingDoc } from "@/lib/billing";

/**
 * A payment-request document on a white "page". Pure markup: rendered in the
 * admin preview, on the public link page and captured into the PDF.
 *
 * This is a payment request (דרישת תשלום), not a tax invoice: a tax invoice
 * or receipt is issued in registered accounting software when paid.
 */
export default function DocView({ doc, id }: { doc: BillingDoc; id?: string }) {
  const b = doc.businessSnapshot;
  const c = doc.clientSnapshot;
  const t = docTotals(doc);
  return (
    <div
      id={id}
      dir="rtl"
      className="theme-lock bg-white text-slate-900 w-full max-w-[794px] mx-auto px-10 py-10 text-[13px] leading-relaxed"
      style={{ fontFamily: "var(--font-heebo), Arial, sans-serif" }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-6 pb-6 border-b-2 border-slate-900">
        <div>
          <div className="text-2xl font-black">{b.businessName}</div>
          <div className="text-slate-600 mt-1 space-y-0.5">
            {b.taxId && <div>ע.מ / ח.פ: {b.taxId}</div>}
            {b.address && <div>{b.address}</div>}
            <div dir="ltr" className="text-right">
              {[b.phone, b.email, b.website].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>
        <div className="text-left shrink-0">
          <div className="text-xl font-black">דרישת תשלום</div>
          <div className="text-slate-600 mt-1">מס׳ {doc.number}</div>
          <div className="text-slate-600">תאריך: {fmtDay(doc.issuedAt)}</div>
          <div className="font-bold">לתשלום עד: {fmtDay(doc.dueDate)}</div>
        </div>
      </div>

      {/* Client */}
      <div className="py-5">
        <div className="text-slate-500 text-xs mb-1">לכבוד</div>
        <div className="font-bold text-base">{c.name}</div>
        <div className="text-slate-600">
          {[c.contactName, c.taxId && `ע.מ / ח.פ ${c.taxId}`, c.address, c.phone, c.email].filter(Boolean).join(" · ")}
        </div>
      </div>

      {/* Lines */}
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-slate-100 text-slate-700">
            <th className="text-right font-bold py-2 px-3">תיאור</th>
            <th className="text-center font-bold py-2 px-3 w-16">כמות</th>
            <th className="text-left font-bold py-2 px-3 w-28">מחיר</th>
            <th className="text-left font-bold py-2 px-3 w-28">סה״כ</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l, i) => (
            <tr key={i} className="border-b border-slate-200">
              <td className="py-2.5 px-3">{l.description}</td>
              <td className="py-2.5 px-3 text-center tabular-nums">{l.quantity}</td>
              <td className="py-2.5 px-3 text-left tabular-nums">{money(l.unitPrice)}</td>
              <td className="py-2.5 px-3 text-left tabular-nums">{money(l.quantity * l.unitPrice)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals */}
      <div className="flex justify-end mt-4">
        <div className="w-64 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-600">סכום לפני מע״מ</span>
            <span className="tabular-nums">{money(t.subtotal)}</span>
          </div>
          {doc.vatRate > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-600">מע״מ {doc.vatRate}%</span>
              <span className="tabular-nums">{money(t.vat)}</span>
            </div>
          )}
          <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-base font-black">
            <span>סה״כ לתשלום</span>
            <span className="tabular-nums">{money(t.total)}</span>
          </div>
        </div>
      </div>

      {doc.notes && (
        <div className="mt-6">
          <div className="text-slate-500 text-xs mb-1">הערות</div>
          <div className="whitespace-pre-line">{doc.notes}</div>
        </div>
      )}

      {b.paymentInfo && (
        <div className="mt-6 rounded-lg bg-slate-50 border border-slate-200 p-4">
          <div className="font-bold mb-1">פרטים לתשלום</div>
          <div className="whitespace-pre-line text-slate-700">{b.paymentInfo}</div>
        </div>
      )}

      <div className="mt-10 pt-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
        {b.footerNote && <div>{b.footerNote}</div>}
        <div>מסמך זה הוא דרישת תשלום ואינו חשבונית מס. חשבונית מס / קבלה תונפק עם קבלת התשלום.</div>
      </div>
    </div>
  );
}
