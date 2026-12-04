import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { services } from "@/lib/services-data";
import { industries } from "@/lib/industries-data";
import { SITE_URL } from "@/lib/site";
import Icon from "@/components/pages/Icon";
import PageHero from "@/components/pages/PageHero";
import CtaBlock from "@/components/pages/CtaBlock";

export const metadata: Metadata = {
  title: "שירותים: בוט וואטסאפ, מענה טלפוני AI, אתרים, אפליקציות, משחקים ואוטומציות",
  description:
    "כל השירותים של 3AI לעסקים: בוט WhatsApp, סוכן קולי למענה טלפוני, בניית אתרים ודפי נחיתה, אפליקציות ומערכות ניהול, פיתוח משחקים, חיבורי API ו-MCP ואוטומציות.",
  alternates: { canonical: "/services" },
  openGraph: { url: "/services", title: "השירותים של 3AI", type: "website" },
};

export default function ServicesIndex() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: services.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.name, url: `${SITE_URL}/services/${s.slug}` })),
  };
  return (
    <div dir="rtl" className="min-h-screen bg-[#030712]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero
        crumbs={[
          { href: "/", label: "בית" },
          { href: "/services", label: "שירותים" },
        ]}
        title="מה אנחנו בונים לעסקים"
        lead="מבוט שעונה בוואטסאפ ועד מערכת שלמה או משחק. הכל מחובר למערכות שכבר יש לך, בעברית, ובלי נעילה אלינו."
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {services.map((s) => (
            <Link
              key={s.slug}
              href={`/services/${s.slug}`}
              className="group glass rounded-2xl border border-white/10 p-6 hover:border-cyan-500/40 transition-colors flex flex-col"
            >
              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${s.color} grid place-items-center mb-4`}>
                <Icon name={s.icon} className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-lg font-black text-white mb-2">{s.name}</h2>
              <p className="text-sm text-slate-400 leading-relaxed flex-1">{s.tagline}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-cyan-400 group-hover:gap-2 transition-all">
                לפרטים <ArrowLeft className="w-4 h-4" />
              </span>
            </Link>
          ))}
        </div>

        <section>
          <h2 className="text-2xl font-black text-white mb-4">לפי תחום</h2>
          <div className="flex flex-wrap gap-2">
            {industries.map((i) => (
              <Link key={i.slug} href={`/industries/${i.slug}`} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-slate-200 hover:border-cyan-500/40 hover:text-white">
                <Icon name={i.icon} className="w-4 h-4 text-cyan-400" />
                {i.name}
              </Link>
            ))}
          </div>
        </section>

        <CtaBlock />
      </div>
    </div>
  );
}
