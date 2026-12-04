import type { Metadata } from "next";
import { Suspense } from "react";
import PageHero from "@/components/pages/PageHero";
import CtaBlock from "@/components/pages/CtaBlock";
import { SITE_URL } from "@/lib/site";
import { ourPrice, pricing } from "@/lib/pricing-data";
import PricingTable from "./PricingTable";

export const metadata: Metadata = {
  title: "מחירים: בוט WhatsApp, סוכן קולי, אתרים, אפליקציות, CRM ואוטומציות",
  description:
    "מחירון שקוף: דף נחיתה, אתר תדמית, חנות, מערכת זימון תורים, CRM, אפליקציה, בוט WhatsApp, סוכן קולי AI, אוטומציות ומשחקים. ואם יקר לך, נתאים חבילה לתקציב שלך.",
  alternates: { canonical: "/pricing" },
  openGraph: { url: "/pricing", title: "מחירים | 3AI", type: "website" },
};

export default function PricingPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "OfferCatalog",
    name: "מחירון 3AI",
    url: `${SITE_URL}/pricing`,
    itemListElement: pricing.flatMap((s) =>
      s.tiers.map((t) =>
        s.billing === "monthly"
          ? {
              "@type": "Offer",
              name: `${s.name}: ${t.name}`,
              priceSpecification: {
                "@type": "UnitPriceSpecification",
                price: ourPrice(t.marketMonthly ?? 0, true),
                priceCurrency: "ILS",
                unitText: "MONTH",
              },
              url: `${SITE_URL}/pricing?s=${s.slug}`,
            }
          : {
              "@type": "Offer",
              name: `${s.name}: ${t.name}`,
              price: ourPrice(t.market),
              priceCurrency: "ILS",
              url: `${SITE_URL}/pricing?s=${s.slug}`,
            },
      ),
    ),
  };
  return (
    <div dir="rtl" className="min-h-screen bg-[#030712]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero
        crumbs={[
          { href: "/", label: "בית" },
          { href: "/pricing", label: "מחירים" },
        ]}
        title="מחירים ברורים, בלי הפתעות"
        lead="בחר שירות וראה כמה זה עולה. אתרים ודפי נחיתה בתשלום חודשי קבוע בלי דמי הקמה, ומערכות בתשלום חד-פעמי שאפשר לפרוס. יקר לך? כתוב כמה נוח לך ונתאים לך משהו."
      />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-16">
        <Suspense fallback={<div className="h-[600px]" />}>
          <PricingTable />
        </Suspense>
        <CtaBlock />
      </div>
    </div>
  );
}
