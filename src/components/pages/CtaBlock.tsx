import Link from "next/link";
import { Calculator, MessageCircle } from "lucide-react";
import { WHATSAPP_URL } from "@/lib/site";

export default function CtaBlock({ title = "רוצה לראות איך זה יעבוד אצלך?", text }: { title?: string; text?: string }) {
  return (
    <div className="glass rounded-2xl border border-cyan-500/20 p-8 text-center">
      <h2 className="text-2xl font-black text-white mb-3">{title}</h2>
      <p className="text-slate-400 mb-6 max-w-xl mx-auto">
        {text || "שיחת אפיון של 20 דקות, בלי עלות ובלי התחייבות. נבין מה צריך ונשלח הצעה מסודרת תוך 24 שעות."}
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link href="/#contact" className="btn-primary inline-flex items-center justify-center gap-2 px-8 py-3">
          קבל שיחת אפיון חינם
        </Link>
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-green-500/40 text-green-300 font-semibold hover:bg-green-500/10"
        >
          <MessageCircle className="w-4 h-4" /> WhatsApp
        </a>
        <Link
          href="/calculator"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-white/15 text-slate-200 font-semibold hover:bg-white/5"
        >
          <Calculator className="w-4 h-4" /> מחשבון חיסכון
        </Link>
      </div>
    </div>
  );
}
