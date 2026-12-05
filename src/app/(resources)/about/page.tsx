import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CheckCircle } from "lucide-react";
import { services } from "@/lib/services-data";
import { pricingBySlug, startingPrice } from "@/lib/pricing-data";
import { industries } from "@/lib/industries-data";
import { ENTITY_SUMMARY, PHONE_DISPLAY, PHONE_E164, SITE_NAME, SITE_URL, SOCIAL_PROFILES, WHATSAPP_URL } from "@/lib/site";
import Icon from "@/components/pages/Icon";
import PageHero from "@/components/pages/PageHero";
import CtaBlock from "@/components/pages/CtaBlock";
import Faq from "@/components/pages/Faq";

export const metadata: Metadata = {
  title: "אודות 3AI: חברת פיתוח סוכני AI ובוטים לוואטסאפ מתל אביב",
  description:
    "מי זה 3AI (AIAIAI): חברה ישראלית מתל אביב שבונה סוכני AI שמחוברים למערכות העסק, בוט וואטסאפ, סוכן קולי, חיבורי API ו-MCP ואוטומציות. איך אנחנו עובדים, עם מי, ובאילו טכנולוגיות.",
  alternates: { canonical: "/about" },
  openGraph: { url: "/about", title: "אודות 3AI", type: "profile", locale: "he_IL" },
  twitter: { card: "summary_large_image", title: "אודות 3AI: סוכני AI ובוטים לוואטסאפ לעסקים" },
};

const facts = [
  { label: "שם", value: "3AI (גם AIAIAI)" },
  { label: "מיקום", value: "תל אביב, ישראל. עובדים עם עסקים בכל הארץ" },
  { label: "תחום", value: "סוכני AI, בוטים לוואטסאפ, חיבורי API ו-MCP, אוטומציות" },
  { label: "שפה", value: "עברית, וגם אנגלית" },
  { label: "מודלים", value: "Claude, OpenAI ו-Gemini, לפי מה שמתאים לפרויקט" },
  { label: "זמן הקמה", value: "פתרון ראשון באוויר תוך ימים" },
];

const how = [
  { step: "שיחת אפיון", desc: "20 דקות, בלי עלות. מבינים איפה הולך הזמן ואילו מערכות יש לך." },
  { step: "הצעה כתובה", desc: "תוך 24 שעות: מה נבנה, למה זה יתחבר, כמה זה עולה ומתי זה עולה לאוויר." },
  { step: "בנייה וחיבור", desc: "מחברים את הסוכן ל-CRM, ליומן, לוואטסאפ או למסד הנתונים, עם הרשאה לכל פעולה." },
  { step: "השקה וליווי", desc: "בודקים על שיחות אמיתיות, מכווננים, ומלווים עם ניטור ותמיכה בעברית." },
];

const principles = [
  "AI שמחובר לנתונים האמיתיים של העסק, לא צ'אטבוט שעונה מתסריט",
  "הרשאה מוגדרת לכל פעולה, הצפנה ולוג מלא של כל מה שהסוכן עשה",
  "עמידה בחוק הגנת הפרטיות, והמידע של הלקוחות שלך לא משמש לאימון מודלים",
  "מחירים שקופים ומפורסמים באתר, לפני שמתחילים",
  "תמיד אפשר לעבור לנציג אנושי, והלקוח יודע שהוא מדבר עם AI",
];

const aboutFaqs = [
  { q: "מה זה 3AI?", a: ENTITY_SUMMARY },
  {
    q: "איפה 3AI ממוקמת ועם מי היא עובדת?",
    a: "3AI ממוקמת בתל אביב ועובדת עם עסקים בכל הארץ: קליניקות, מסעדות, חנויות אונליין, משרדי עורכי דין ורואי חשבון, נדל״ן, נותני שירות, חברות SaaS וארגונים שצריכים AI פנימי עם הרשאות.",
  },
  {
    q: "במה 3AI שונה מחברה שבונה צ'אטבוטים?",
    a: "צ'אטבוט רגיל עונה מתסריט. 3AI בונה סוכנים שמחוברים למערכות של העסק דרך API ושרתי MCP: הם בודקים זמינות ביומן, שולפים נתונים ממסד הנתונים, פותחים כרטיס ב-CRM ומבצעים פעולות, עם הרשאה מוגדרת לכל פעולה.",
  },
  {
    q: "כמה עולה לעבוד עם 3AI?",
    a: `כל המחירים מפורסמים בעמוד המחירון (${SITE_URL}/pricing), לפני מע״מ. בוט WhatsApp, למשל, מתחיל ב-₪${new Intl.NumberFormat("he-IL").format(startingPrice(pricingBySlug["whatsapp-bot"]).amount)} ועולה לאוויר תוך שבוע. שיחת האפיון הראשונה בחינם, והצעה כתובה נשלחת תוך 24 שעות.`,
  },
  {
    q: "איך יוצרים קשר עם 3AI?",
    a: `בטלפון ${PHONE_DISPLAY}, בוואטסאפ, או בטופס יצירת הקשר באתר ${SITE_URL}. עונים בעברית, בדרך כלל באותו יום.`,
  },
];

export default function AboutPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        "@id": `${SITE_URL}/about#page`,
        url: `${SITE_URL}/about`,
        name: "אודות 3AI",
        inLanguage: "he-IL",
        about: { "@id": `${SITE_URL}/#organization` },
        mainEntity: { "@id": `${SITE_URL}/#organization` },
        isPartOf: { "@id": `${SITE_URL}/#website` },
      },
      {
        "@type": "FAQPage",
        mainEntity: aboutFaqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "בית", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "אודות", item: `${SITE_URL}/about` },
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
          { href: "/about", label: "אודות" },
        ]}
        title="אודות 3AI: סוכני AI שמחוברים למערכות של העסק"
        lead={ENTITY_SUMMARY}
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-16">
        <section aria-labelledby="facts">
          <h2 id="facts" className="text-2xl font-black text-white mb-6">
            {SITE_NAME} בקצרה
          </h2>
          <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {facts.map((f) => (
              <div key={f.label} className="glass rounded-2xl border border-white/10 p-5">
                <dt className="text-xs text-slate-400 mb-1">{f.label}</dt>
                <dd className="font-bold text-white">{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className="text-2xl font-black text-white mb-4">מה אנחנו בונים</h2>
          <p className="text-slate-300 leading-relaxed mb-6 max-w-3xl">
            כל פרויקט מתחיל מבעיה אמיתית בעסק: פניות שלא נענות, שעות על הטלפון, נתונים שמפוזרים בין מערכות. אלה השירותים שלנו, כל אחד עם עמוד מפורט, דוגמאות ומחיר:
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            {services.map((s) => (
              <Link key={s.slug} href={`/services/${s.slug}`} className="group flex items-start gap-3 glass rounded-xl border border-white/10 p-4 hover:border-cyan-500/40">
                <Icon name={s.icon} className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                <span className="flex-1">
                  <span className="block font-semibold text-white">{s.name}</span>
                  <span className="block text-sm text-slate-400 mt-0.5">{s.tagline}</span>
                </span>
                <ArrowLeft className="w-4 h-4 text-slate-500 mt-1" />
              </Link>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-black text-white mb-4">עם מי אנחנו עובדים</h2>
          <div className="flex flex-wrap gap-2">
            {industries.map((i) => (
              <Link key={i.slug} href={`/industries/${i.slug}`} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-slate-200 hover:border-cyan-500/40 hover:text-white">
                <Icon name={i.icon} className="w-4 h-4 text-cyan-400" />
                {i.name}
              </Link>
            ))}
          </div>
          <p className="text-slate-400 text-sm mt-4">
            בין הלקוחות: RNT Games, Esheg, אילן בר חנין ויצחקי גרופ.{" "}
            <Link href="/#testimonials" className="text-cyan-300 underline underline-offset-4">
              מה הם אומרים
            </Link>
          </p>
        </section>

        <section className="grid md:grid-cols-2 gap-6">
          <div className="glass rounded-2xl border border-white/10 p-6">
            <h2 className="text-xl font-black text-white mb-4">איך אנחנו עובדים</h2>
            <ol className="space-y-4">
              {how.map((h, i) => (
                <li key={h.step} className="flex gap-3">
                  <span className="w-7 h-7 rounded-full bg-cyan-500/15 text-cyan-300 text-sm font-black grid place-items-center shrink-0">{i + 1}</span>
                  <div>
                    <div className="font-bold text-white">{h.step}</div>
                    <div className="text-sm text-slate-400">{h.desc}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="glass rounded-2xl border border-white/10 p-6">
            <h2 className="text-xl font-black text-white mb-4">במה אנחנו מאמינים</h2>
            <ul className="space-y-3">
              {principles.map((p) => (
                <li key={p} className="flex gap-3 text-slate-300">
                  <CheckCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-1" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-black text-white mb-6">שאלות על 3AI</h2>
          <Faq faqs={aboutFaqs} />
        </section>

        <section className="glass rounded-2xl border border-white/10 p-6">
          <h2 className="text-xl font-black text-white mb-3">יצירת קשר</h2>
          <ul className="space-y-2 text-slate-300">
            <li>
              טלפון:{" "}
              <a href={`tel:${PHONE_E164}`} className="text-cyan-300" dir="ltr">
                {PHONE_DISPLAY}
              </a>
            </li>
            <li>
              WhatsApp:{" "}
              <a href={WHATSAPP_URL} className="text-cyan-300" target="_blank" rel="noopener noreferrer">
                שלחו הודעה
              </a>
            </li>
            <li>
              טופס:{" "}
              <Link href="/#contact" className="text-cyan-300">
                השאירו פרטים ונחזור אליכם
              </Link>
            </li>
            <li>
              פייסבוק:{" "}
              <a href={SOCIAL_PROFILES.facebook} className="text-cyan-300" target="_blank" rel="noopener noreferrer">
                הדף של 3AI
              </a>
            </li>
            <li>
              לינקדאין:{" "}
              <a href={SOCIAL_PROFILES.linkedin} className="text-cyan-300" target="_blank" rel="noopener noreferrer">
                3AI ב-LinkedIn
              </a>
            </li>
            <li>מיקום: תל אביב, ישראל</li>
          </ul>
        </section>

        <CtaBlock />
      </div>
    </div>
  );
}
