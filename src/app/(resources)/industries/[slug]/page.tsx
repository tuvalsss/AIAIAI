import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, XCircle } from "lucide-react";
import { industries, industryBySlug } from "@/lib/industries-data";
import { serviceBySlug } from "@/lib/services-data";
import { SITE_URL } from "@/lib/site";
import Icon from "@/components/pages/Icon";
import PageHero from "@/components/pages/PageHero";
import CtaBlock from "@/components/pages/CtaBlock";
import Faq from "@/components/pages/Faq";

export function generateStaticParams() {
  return industries.map((i) => ({ slug: i.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const ind = industryBySlug(slug);
  if (!ind) return {};
  const url = `/industries/${ind.slug}`;
  return {
    title: ind.metaTitle,
    description: ind.metaDescription,
    alternates: { canonical: url },
    openGraph: { url, title: ind.metaTitle, description: ind.metaDescription, type: "website", locale: "he_IL" },
  };
}

export default async function IndustryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ind = industryBySlug(slug);
  if (!ind) notFound();

  const url = `${SITE_URL}/industries/${ind.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        mainEntity: ind.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "בית", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "לפי תחום", item: `${SITE_URL}/industries` },
          { "@type": "ListItem", position: 3, name: ind.name, item: url },
        ],
      },
    ],
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#030712]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero
        crumbs={[
          { href: "/", label: "בית" },
          { href: "/industries", label: "לפי תחום" },
          { href: `/industries/${ind.slug}`, label: ind.name },
        ]}
        title={ind.h1}
        lead={ind.intro}
      >
        <div className="mt-8">
          <Link href="/#contact" className="btn-primary inline-flex items-center justify-center gap-2 px-8 py-3">
            קבל שיחת אפיון חינם
          </Link>
        </div>
      </PageHero>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-16">
        <section>
          <h2 className="text-2xl font-black text-white mb-5">נשמע מוכר?</h2>
          <ul className="grid sm:grid-cols-2 gap-3">
            {ind.pains.map((p) => (
              <li key={p} className="flex gap-3 glass rounded-xl border border-white/10 p-4 text-slate-300">
                <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                {p}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-black text-white mb-5">מה אנחנו בונים בשבילך</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {ind.solutions.map((sol) => {
              const svc = serviceBySlug(sol.service);
              return (
                <Link key={sol.title} href={`/services/${sol.service}`} className="group glass rounded-2xl border border-white/10 p-6 hover:border-cyan-500/40 transition-colors">
                  <div className="flex items-center gap-3 mb-2">
                    {svc && <Icon name={svc.icon} className="w-5 h-5 text-cyan-400" />}
                    <h3 className="font-black text-white">{sol.title}</h3>
                  </div>
                  <p className="text-sm text-slate-400 leading-relaxed mb-3">{sol.body}</p>
                  {svc && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 group-hover:gap-2 transition-all">
                      {svc.name} <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </section>

        <section className="glass rounded-2xl border border-cyan-500/20 p-6 md:p-8">
          <h2 className="text-xl font-black text-white mb-5">ככה זה נראה ביום רגיל</h2>
          <ol className="space-y-4">
            {ind.dayWith.map((d, i) => (
              <li key={i} className="flex gap-3 text-slate-300 leading-relaxed">
                <span className="w-7 h-7 rounded-full bg-cyan-500/15 text-cyan-300 text-sm font-black grid place-items-center shrink-0">{i + 1}</span>
                {d}
              </li>
            ))}
          </ol>
          {ind.caseStudy && (
            <Link href={`/blog/${ind.caseStudy.slug}`} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-cyan-400 hover:text-cyan-300">
              <BookOpen className="w-4 h-4" /> {ind.caseStudy.title}
            </Link>
          )}
        </section>

        <section>
          <h2 className="text-2xl font-black text-white mb-6">שאלות נפוצות</h2>
          <Faq faqs={ind.faqs} />
        </section>

        <CtaBlock />

        <section>
          <h2 className="text-xl font-black text-white mb-4">תחומים נוספים</h2>
          <div className="flex flex-wrap gap-2">
            {industries
              .filter((o) => o.slug !== ind.slug)
              .map((o) => (
                <Link key={o.slug} href={`/industries/${o.slug}`} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-slate-200 hover:border-cyan-500/40 hover:text-white">
                  <Icon name={o.icon} className="w-4 h-4 text-cyan-400" />
                  {o.name}
                </Link>
              ))}
          </div>
        </section>
      </div>
    </div>
  );
}
