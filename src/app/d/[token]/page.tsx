import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DocView from "@/components/billing/DocView";
import { findDocByToken } from "@/lib/billing-store";
import DocActions from "./DocActions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "דרישת תשלום",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

/** Public view of one payment request, reachable only through its secret link. */
export default async function DocPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await findDocByToken(token).catch(() => null);
  if (!doc) notFound();
  return (
    <div className="theme-lock min-h-screen bg-slate-200 py-6 sm:py-10 px-2 print:bg-white print:p-0">
      <DocActions number={doc.number} />
      <div className="shadow-xl print:shadow-none max-w-[794px] mx-auto">
        <DocView doc={doc} id="doc-page" />
      </div>
    </div>
  );
}
