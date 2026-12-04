"use client";

import { useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import { docToPdf, downloadBlob, pdfFileName } from "@/lib/doc-pdf";

export default function DocActions({ number }: { number: number }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    const el = document.getElementById("doc-page");
    if (!el) return;
    setBusy(true);
    try {
      downloadBlob(await docToPdf(el), pdfFileName(number));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div dir="rtl" className="max-w-[794px] mx-auto mb-4 flex justify-end gap-2 print:hidden">
      <button onClick={() => window.print()} className="flex items-center gap-2 bg-white text-slate-800 rounded-lg px-4 py-2 text-sm font-semibold shadow hover:bg-slate-50">
        <Printer className="w-4 h-4" /> הדפסה
      </button>
      <button onClick={download} disabled={busy} className="flex items-center gap-2 bg-slate-900 text-white rounded-lg px-4 py-2 text-sm font-semibold shadow hover:bg-slate-800 disabled:opacity-60">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} הורדת PDF
      </button>
    </div>
  );
}
