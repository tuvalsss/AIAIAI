import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL, WHATSAPP_URL } from "@/lib/site";
import { faqs } from "@/lib/faq-data";

export const metadata: Metadata = {
  title: "שאלות נפוצות: בוט וואטסאפ, MCP, חיבור למסד נתונים ואבטחה",
  description: "תשובות על שירותי 3AI: כמה עולה בוט WhatsApp, מה זה MCP, איך מחברים AI ל-CRM ולמסד הנתונים, איך שומרים על המידע, זמני הקמה ועוד.",
  alternates: { canonical: "/faq" },
  openGraph: { url: "/faq", title: "שאלות נפוצות | 3AI", type: "website" },
};


const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "בית", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "שאלות נפוצות", item: `${SITE_URL}/faq` },
  ],
};

export default function FAQPage() {
  return (
    <div className="min-h-screen bg-[#030712] text-slate-100" dir="rtl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <div className="relative bg-gradient-to-b from-[#0d1b3e] to-[#030712] py-20 px-4 text-center overflow-hidden">
        <div className="absolute inset-0 grid-bg" />
        <div className="relative max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/30 rounded-full px-4 py-2 mb-4 text-sm text-green-300">
            ❓ שאלות ותשובות
          </div>
          <h1 className="text-4xl md:text-5xl font-black text-white mb-4">שאלות נפוצות</h1>
          <p className="text-slate-400 text-lg">על בוטים לוואטסאפ, MCP, חיבור למסדי נתונים, אבטחה ומחירים</p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-16 space-y-4">
        {faqs.map((faq, i) => (
          <details key={i} className="group bg-white/5 rounded-2xl border border-white/10 p-6 hover:border-cyan-500/20 transition-colors" open={i < 3}>
            <summary className="text-lg font-bold text-white flex items-start gap-3 cursor-pointer list-none">
              <span className="text-cyan-400 text-sm font-black mt-0.5 flex-shrink-0">Q.</span>
              <span className="flex-1">{faq.q}</span>
              <span className="text-slate-500 group-open:rotate-45 transition-transform text-xl leading-none">+</span>
            </summary>
            <p className="text-slate-400 text-sm leading-relaxed pr-6 mt-3">{faq.a}</p>
          </details>
        ))}

        <div className="text-center bg-gradient-to-r from-cyan-900/20 to-violet-900/20 rounded-2xl border border-white/10 p-10 mt-8">
          <h3 className="text-xl font-black text-white mb-2">יש לך שאלה שלא נענתה?</h3>
          <p className="text-slate-400 text-sm mb-6">דבר ישירות עם הצוות, נשמח לענות</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/#contact" className="bg-cyan-400 text-black font-bold px-8 py-3 rounded-xl hover:bg-cyan-300 transition-colors">
              צור קשר
            </Link>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="border border-green-500/40 text-green-400 font-medium px-8 py-3 rounded-xl hover:border-green-400 transition-colors">
              WhatsApp ישיר
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
