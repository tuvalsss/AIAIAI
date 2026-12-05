import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import Script from "next/script";
import SiteAnalytics from "@/components/SiteAnalytics";
import Preloader from "@/components/Preloader";
import VisitTracker from "@/components/VisitTracker";
import "./globals.css";
import "./theme-light.css";
import { THEME_SCRIPT } from "@/components/theme/themeScript";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, ENTITY_SUMMARY, KEYWORDS, KNOWS_ABOUT, PHONE_E164, SITE_NAME, SITE_URL, SOCIAL_PROFILES, WHATSAPP_URL } from "@/lib/site";
import { services } from "@/lib/services-data";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-heebo",
  display: "swap",
  weight: ["400", "500", "700", "900"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  keywords: KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "technology",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  icons: {
    icon: [
      { url: "/icon.png", sizes: "64x64", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    locale: "he_IL",
    url: SITE_URL,
    siteName: `${SITE_NAME} – סוכני AI לעסקים`,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  other: { "geo.region": "IL", "geo.placename": "Tel Aviv" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#030712" },
  ],
  width: "device-width",
  initialScale: 1,
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["Organization", "ProfessionalService"],
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      legalName: SITE_NAME,
      alternateName: ["AIAIAI", "אייאייאיי", "3AI סוכני AI לעסקים", "3ai.co.il"],
      url: SITE_URL,
      logo: { "@type": "ImageObject", "@id": `${SITE_URL}/#logo`, url: `${SITE_URL}/icon-512.png`, width: 512, height: 512, caption: SITE_NAME },
      image: `${SITE_URL}/og-square.jpg`,
      description: ENTITY_SUMMARY,
      disambiguatingDescription: "חברת פיתוח ישראלית מתל אביב לסוכני AI ובוטים לוואטסאפ לעסקים, באתר 3ai.co.il.",
      slogan: "AI שמחובר למערכות של העסק שלך. לא עוד צ'אטבוט.",
      telephone: PHONE_E164,
      address: { "@type": "PostalAddress", addressLocality: "תל אביב", addressRegion: "תל אביב", addressCountry: "IL" },
      areaServed: { "@type": "Country", name: "Israel" },
      priceRange: "₪₪",
      currenciesAccepted: "ILS",
      knowsLanguage: ["he", "en"],
      knowsAbout: KNOWS_ABOUT,
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "sales",
          telephone: PHONE_E164,
          areaServed: "IL",
          availableLanguage: ["Hebrew", "English"],
          url: `${SITE_URL}/#contact`,
        },
        { "@type": "ContactPoint", contactType: "customer support", url: WHATSAPP_URL, availableLanguage: ["Hebrew", "English"] },
      ],
      sameAs: [...Object.values(SOCIAL_PROFILES), WHATSAPP_URL],
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "שירותי AI לעסקים",
        itemListElement: services.map((s) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: s.name, url: `${SITE_URL}/services/${s.slug}`, description: s.metaDescription },
        })),
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      alternateName: "AIAIAI",
      description: DEFAULT_DESCRIPTION,
      inLanguage: "he-IL",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
  ],
};

const GTAG_ID = process.env.NEXT_PUBLIC_GTAG_ID || "AW-18158835511";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="he" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body suppressHydrationWarning className={`${heebo.variable} font-heebo bg-[#030712] text-slate-100 antialiased`}>
        <Preloader />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:right-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-cyan-500 focus:text-white focus:rounded-lg focus:font-bold"
        >
          דלג לתוכן הראשי
        </a>
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${GTAG_ID}`} strategy="lazyOnload" />
        <Script id="gtag-init" strategy="lazyOnload">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
// Document links carry a secret token; never send them to Google.
if (!location.pathname.startsWith('/d/')) gtag('config', '${GTAG_ID}');`}
        </Script>
        <VisitTracker />
        {process.env.VERCEL === "1" && <SiteAnalytics />}
      </body>
    </html>
  );
}
