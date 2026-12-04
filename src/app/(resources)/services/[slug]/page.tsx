import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle, Clock } from "lucide-react";
import { pricingBySlug, startingPrice } from "@/lib/pricing-data";
import { serviceBySlug, services } from "@/lib/services-data";
import { industryBySlug } from "@/lib/industries-data";
import { PHONE_E164, SITE_NAME, SITE_URL } from "@/lib/site";
import Icon from "@/components/pages/Icon";
import PageHero from "@/components/pages/PageHero";
import CtaBlock from "@/components/pages/CtaBlock";
import Faq from "@/components/pages/Faq";

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const s = serviceBySlug(slug);
  if (!s) return {};
  const url = `/services/${s.slug}`;
  return {
    title: s.metaTitle,
    description: s.metaDescription,
    alternates: { canonical: url },
    openGraph: { url, title: s.metaTitle, description: s.metaDescription, type: "website", locale: "he_IL" },
    twitter: { card: "summary_large_image", title: s.metaTitle, description: s.metaDescription },
  };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = serviceBySlug(slug);
  if (!s) notFound();

  const url = `${SITE_URL}/services/${s.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: s.name,
        serviceType: s.name,
        description: s.metaDescription,
        url,
        areaServed: { "@type": "Country", name: "Israel" },
        provider: { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE_NAME, telephone: PHONE_E164 },
      },
      {
        "@type": "FAQPage",
        mainEntity: s.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "בית", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "שירותים", item: `${SITE_URL}/services` },
          { "@type": "ListItem", position: 3, name: s.name, item: url },
        ],
      },
    ],
  };

  const others = services.filter((o) => o.slug !== s.slug).slice(0, 6);
  const fits = s.industries.map(industryBySlug).filter(Boolean);

  return (
    <div dir="rtl" className="min-h-screen bg-[#030712]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero
        crumbs={[
          { href: "/", label: "בית" },
          { href: "/services", label: "שירותים" },
          { href: `/services/${s.slug}`, label: s.name },
        ]}
        title={s.h1}
        lead={s.tagline}
        color={s.color}
      >
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link href="/#contact" className="btn-primary inline-flex items-center justify-center gap-2 px-8 py-3">
            קבל שיחת אפיון חינם
          </Link>
        </div>
      </PageHero>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-16">
        <p className="text-lg text-slate-300 leading-relaxed max-w-3xl">{s.intro}</p>

        <section>
          <h2 className="text-2xl font-black text-white mb-6">מה זה כולל</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {s.features.map((f) => (
              <div key={f.title} className="glass rounded-2xl border border-white/10 p-6">
                <h3 className="font-black text-white mb-2 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-cyan-400 shrink-0" />
                  {f.title}
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid md:grid-cols-2 gap-6">
          <div className="glass rounded-2xl border border-white/10 p-6">
            <h2 className="text-xl font-black text-white mb-4">דוגמאות לשימוש</h2>
            <ul className="space-y-3">
              {s.examples.map((e) => (
                <li key={e} className="flex gap-3 text-slate-300">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                  {e}
                </li>
              ))}
            </ul>
          </div>
          <div className="glass rounded-2xl border border-white/10 p-6">
            <h2 className="text-xl font-black text-white mb-4">איך זה עובד</h2>
            <ol className="space-y-4">
              {s.process.map((p, i) => (
                <li key={p.step} className="flex gap-3">
                  <span className="w-7 h-7 rounded-full bg-cyan-500/15 text-cyan-300 text-sm font-black grid place-items-center shrink-0">{i + 1}</span>
                  <div>
                    <div className="font-bold text-white">{p.step}</div>
                    <div className="text-sm text-slate-400">{p.desc}</div>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-5 pt-4 border-t border-white/10 text-sm text-slate-300 flex gap-2">
              <Clock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              {s.timeline}
            </p>
            {pricingBySlug[s.slug] && (
              <Link
                href={`/pricing?s=${s.slug}`}
                className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-cyan-500/10 border border-cyan-500/25 px-4 py-3 text-sm text-white hover:bg-cyan-500/15 transition-colors"
              >
                <span>
                  החל מ-<strong className="font-black">₪{new Intl.NumberFormat("he-IL").format(startingPrice(pricingBySlug[s.slug]).amount)}</strong>
                  {startingPrice(pricingBySlug[s.slug]).monthly && <span> לחודש</span>}
                  <span className="text-slate-400"> · לפני מע״מ</span>
                </span>
                <span className="text-cyan-300 flex items-center gap-1">
                  לכל המחירים <ArrowLeft className="w-4 h-4" />
                </span>
              </Link>
            )}
          </div>
        </section>

        {fits.length > 0 && (
          <section>
            <h2 className="text-2xl font-black text-white mb-4">מתאים במיוחד ל</h2>
            <div className="flex flex-wrap gap-2">
              {fits.map((i) => (
                <Link key={i!.slug} href={`/industries/${i!.slug}`} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-slate-200 hover:border-cyan-500/40 hover:text-white">
                  <Icon name={i!.icon} className="w-4 h-4 text-cyan-400" />
                  {i!.name}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="text-2xl font-black text-white mb-6">שאלות נפוצות</h2>
          <Faq faqs={s.faqs} />
        </section>

        <CtaBlock />

        <section>
          <h2 className="text-xl font-black text-white mb-4">שירותים נוספים</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {others.map((o) => (
              <Link key={o.slug} href={`/services/${o.slug}`} className="group flex items-center gap-3 glass rounded-xl border border-white/10 p-4 hover:border-cyan-500/40">
                <Icon name={o.icon} className="w-5 h-5 text-cyan-400 shrink-0" />
                <span className="font-semibold text-slate-200 group-hover:text-white flex-1">{o.name}</span>
                <ArrowLeft className="w-4 h-4 text-slate-500" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
