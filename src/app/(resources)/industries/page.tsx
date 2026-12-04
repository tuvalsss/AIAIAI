import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { industries } from "@/lib/industries-data";
import Icon from "@/components/pages/Icon";
import PageHero from "@/components/pages/PageHero";
import CtaBlock from "@/components/pages/CtaBlock";

export const metadata: Metadata = {
  title: "פתרונות AI לפי תחום: מסעדות, קליניקות, עורכי דין, נדל\"ן, חנויות ובעלי מקצוע",
  description:
    "איך AI ואוטומציה עובדים בתחום שלך: בוט להזמנות במסעדה, מערכת תורים לקליניקה, סינון פניות למשרד, מענה ללידים בנדל\"ן ושירות לקוחות לחנות אונליין.",
  alternates: { canonical: "/industries" },
  openGraph: { url: "/industries", title: "פתרונות לפי תחום | 3AI", type: "website" },
};

export default function IndustriesIndex() {
  return (
    <div dir="rtl" className="min-h-screen bg-[#030712]">
      <PageHero
        crumbs={[
          { href: "/", label: "בית" },
          { href: "/industries", label: "לפי תחום" },
        ]}
        title="פתרונות לפי תחום"
        lead="כל תחום עם הכאבים שלו. בחר את שלך ותראה מה בדיוק אפשר לחסוך ולהרוויח."
      />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-16">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {industries.map((i) => (
            <Link key={i.slug} href={`/industries/${i.slug}`} className="group glass rounded-2xl border border-white/10 p-6 hover:border-cyan-500/40 transition-colors flex flex-col">
              <Icon name={i.icon} className="w-8 h-8 text-cyan-400 mb-4" />
              <h2 className="text-lg font-black text-white mb-2">{i.name}</h2>
              <p className="text-sm text-slate-400 leading-relaxed flex-1">{i.pains[0]}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-cyan-400 group-hover:gap-2 transition-all">
                הפתרונות שלנו <ArrowLeft className="w-4 h-4" />
              </span>
            </Link>
          ))}
        </div>
        <CtaBlock title="התחום שלך לא ברשימה?" text="אנחנו עובדים עם כל עסק שיש לו לקוחות, פניות ומערכות. ספר לנו מה מעסיק אותך ונציע פתרון." />
      </div>
    </div>
  );
}
