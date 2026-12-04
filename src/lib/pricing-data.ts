/**
 * Price list. `market` is the typical price for the same package in the
 * Israeli market (small and mid-size businesses, before VAT; checked Dec 2026
 * against public price lists of Israeli studios, freelancers and SaaS). The
 * price we show is `ourPrice(market)`: half the market price, rounded. The
 * discount is never shown as a discount; the page shows only our final price.
 *
 * Services with `billing: "monthly"` (websites) are sold as a monthly
 * retainer: no setup fee (`market: 0`), only `marketMonthly`.
 *
 * To change a price, change `market` here. Everything else follows.
 */

export const OUR_SHARE = 0.5;

/** Minimum commitment for monthly retainer services, in months. */
export const RETAINER_MONTHS = 12;

/** One-time prices round to ₪50, monthly prices to ₪10. */
export function ourPrice(market: number, monthly = false): number {
  const step = monthly ? 10 : 50;
  return Math.round((market * OUR_SHARE) / step) * step;
}

export type Tier = {
  id: string;
  name: string;
  /** Typical one-time price in the Israeli market, ₪ before VAT. */
  market: number;
  /** Typical monthly fee in the market (hosting, AI usage, support), if any. */
  marketMonthly?: number;
  forWho: string;
  includes: string[];
  timeline: string;
  popular?: boolean;
};

export type PricedService = {
  slug: string;
  name: string;
  short: string;
  icon: string;
  /** "monthly": sold as a retainer, no setup fee. Default: one-time price (+ optional monthly fee). */
  billing?: "monthly";
  tiers: [Tier, Tier, Tier];
  /** The smallest thing we can still deliver well, for budgets below the first tier. */
  starter: { name: string; market: number; marketMonthly?: number; includes: string[]; note: string };
};

export const pricing: PricedService[] = [
  {
    slug: "whatsapp-bot",
    name: "בוט WhatsApp לעסק",
    short: "בוט WhatsApp",
    icon: "MessageSquare",
    tiers: [
      {
        id: "basic",
        name: "בסיס",
        market: 3500,
        marketMonthly: 300,
        forWho: "עסק שרוצה לענות מהר על שאלות חוזרות ולא לפספס לידים",
        includes: ["מענה אוטומטי לשאלות נפוצות", "איסוף פרטי לקוח ושליחה אליך", "העברה לנציג אנושי בלחיצה", "שעות פעילות והודעת מחוץ לשעות"],
        timeline: "עד שבוע",
      },
      {
        id: "pro",
        name: "מקצועי",
        market: 6500,
        marketMonthly: 600,
        popular: true,
        forWho: "עסק שרוצה שהבוט יסגור תורים ומכירות לבד",
        includes: ["כל מה שבבסיס", "AI שמאומן על המידע של העסק", "קביעת תורים ביומן", "חיבור ל-CRM או לגיליון", "תזכורות אוטומטיות ללקוחות"],
        timeline: "1 עד 2 שבועות",
      },
      {
        id: "full",
        name: "מלא",
        market: 12000,
        marketMonthly: 1200,
        forWho: "רשת, כמה סניפים או נפח פניות גבוה",
        includes: ["כל מה שבמקצועי", "תשלומים והזמנות בתוך השיחה", "כמה סניפים ומספרים", "דוחות ודשבורד פניות", "שליחת קמפיינים מאושרים"],
        timeline: "2 עד 4 שבועות",
      },
    ],
    starter: {
      name: "בוט פתיחה",
      market: 1500,
      marketMonthly: 200,
      includes: ["תפריט מענה ל-10 שאלות נפוצות", "איסוף שם וטלפון ושליחה אליך"],
      note: "מתחילים קטן ומשדרגים לבסיס כשזה מוכיח את עצמו. מה ששילמת נקזז מהשדרוג.",
    },
  },
  {
    slug: "ai-voice-agent",
    name: "סוכן קולי למענה טלפוני",
    short: "סוכן קולי",
    icon: "PhoneCall",
    tiers: [
      {
        id: "basic",
        name: "בסיס",
        market: 5000,
        marketMonthly: 800,
        forWho: "עסק שמפספס שיחות כשהוא עסוק או אחרי שעות העבודה",
        includes: ["עונה לכל שיחה בעברית טבעית", "רושם פרטים וסיבת פנייה", "סיכום שיחה אליך ב-WhatsApp", "עונה על שאלות בסיסיות על העסק"],
        timeline: "עד שבוע",
      },
      {
        id: "pro",
        name: "מקצועי",
        market: 10000,
        marketMonthly: 1400,
        popular: true,
        forWho: "קליניקה, משרד או עסק שירות שקובע תורים בטלפון",
        includes: ["כל מה שבבסיס", "קביעה ושינוי תורים ביומן", "רישום ב-CRM", "העברת שיחה לאדם לפי כללים", "הקלטה ותמלול של כל שיחה"],
        timeline: "1 עד 3 שבועות",
      },
      {
        id: "full",
        name: "מלא",
        market: 18000,
        marketMonthly: 2400,
        forWho: "מוקד, רשת או עסק עם הרבה שיחות נכנסות ויוצאות",
        includes: ["כל מה שבמקצועי", "שיחות יוצאות: תזכורות, חזרה ללידים, סקרים", "כמה קווים ושלוחות", "חיבור למערכות פנימיות", "דשבורד שיחות ותובנות"],
        timeline: "3 עד 5 שבועות",
      },
    ],
    starter: {
      name: "מענה לשיחות שלא נענו",
      market: 2000,
      marketMonthly: 300,
      includes: ["עונה רק כשאתה לא זמין", "רושם שם, טלפון וסיבה ושולח לך ב-WhatsApp"],
      note: "הדרך הכי זולה להפסיק לאבד לקוחות בטלפון. משדרגים כשרוצים.",
    },
  },
  {
    slug: "website-development",
    name: "בניית אתרים ודפי נחיתה",
    short: "אתרים",
    icon: "Globe",
    billing: "monthly",
    tiers: [
      {
        id: "landing",
        name: "דף נחיתה",
        market: 0,
        marketMonthly: 350,
        forWho: "קמפיין, שירות אחד או עסק שרק מתחיל",
        includes: ["עמוד אחד ממוקד המרה", "עיצוב מותאם לנייד", "טופס לידים שנשמר ונשלח אליך", "חיבור ל-WhatsApp ול-Analytics", "אחסון, אבטחה וגיבויים כלולים", "שינויים קטנים כל חודש"],
        timeline: "באוויר תוך 3 עד 7 ימים",
      },
      {
        id: "business",
        name: "אתר תדמית",
        market: 0,
        marketMonthly: 600,
        popular: true,
        forWho: "עסק שרוצה אתר מלא שמביא פניות מגוגל",
        includes: ["עד 8 עמודים בעיצוב אישי", "SEO טכני ונתונים מובנים", "בלוג ומערכת עריכה", "הצהרת נגישות והתאמה לתקן", "אחסון, אבטחה, גיבויים ותחזוקה", "עדכוני תוכן כל חודש", "בוט AI באתר (אופציונלי)"],
        timeline: "באוויר תוך 2 עד 3 שבועות",
      },
      {
        id: "store",
        name: "חנות אינטרנטית",
        market: 0,
        marketMonthly: 900,
        forWho: "עסק שמוכר מוצרים אונליין",
        includes: ["קטלוג מוצרים ומלאי", "סליקה ישראלית ותשלומים", "משלוחים וחשבוניות אוטומטיות", "קופונים ומבצעים", "SEO למוצרים", "אחסון, אבטחה, תחזוקה ועדכונים"],
        timeline: "באוויר תוך 3 עד 5 שבועות",
      },
    ],
    starter: {
      name: "דף עסק בסיסי",
      market: 0,
      marketMonthly: 200,
      includes: ["עמוד אחד עם פרטי העסק, שירותים וכפתור WhatsApp", "מותאם לנייד ומהיר, אחסון כלול"],
      note: "נוכחות מקצועית ברשת במחיר של ארוחה. אפשר לעבור לאתר מלא בכל רגע.",
    },
  },
  {
    slug: "app-development",
    name: "אפליקציות, CRM ומערכות זימון",
    short: "אפליקציות ו-CRM",
    icon: "Smartphone",
    tiers: [
      {
        id: "booking",
        name: "מערכת זימון תורים",
        market: 9000,
        forWho: "קליניקה, מספרה, סטודיו או כל עסק שעובד בתורים",
        includes: ["זימון אונליין 24/7", "תזכורות SMS ו-WhatsApp", "ניהול יומן לכמה עובדים", "תשלום מקדמה", "דוח ביטולים והכנסות"],
        timeline: "2 עד 3 שבועות",
      },
      {
        id: "crm",
        name: "CRM מותאם לעסק",
        market: 22000,
        popular: true,
        forWho: "עסק שמנהל לידים, לקוחות ועסקאות באקסל או בכמה כלים",
        includes: ["לידים, לקוחות ועסקאות במקום אחד", "שלבי מכירה ומשימות", "חיבור לאתר, WhatsApp וטלפון", "הרשאות לפי עובד", "דוחות ודשבורד", "סוכן AI שמעדכן ומזכיר"],
        timeline: "4 עד 6 שבועות",
      },
      {
        id: "app",
        name: "אפליקציה (iOS ו-Android)",
        market: 55000,
        forWho: "מוצר, מועדון לקוחות או שירות שצריך אפליקציה בחנויות",
        includes: ["אפיון ועיצוב UX/UI", "אפליקציה לאנדרואיד ו-iOS", "ממשק ניהול", "התראות, התחברות ותשלומים", "העלאה לחנויות"],
        timeline: "2 עד 4 חודשים",
      },
    ],
    starter: {
      name: "מערכת ניהול פשוטה",
      market: 5000,
      includes: ["טבלת לקוחות ולידים עם סטטוסים", "טופס מהאתר שנכנס ישר למערכת", "התראה אליך על כל ליד"],
      note: "תחליף מסודר לאקסל, שגדל ל-CRM מלא כשהעסק צריך.",
    },
  },
  {
    slug: "game-development",
    name: "פיתוח משחקים",
    short: "משחקים",
    icon: "Gamepad2",
    tiers: [
      {
        id: "branded",
        name: "משחק ממותג קצר",
        market: 12000,
        forWho: "קמפיין, השקה או אירוע",
        includes: ["משחק ווב שרץ בלי התקנה", "עיצוב לפי המותג", "טבלת שיאים ופרסים", "איסוף לידים בתוך המשחק"],
        timeline: "2 עד 4 שבועות",
      },
      {
        id: "web",
        name: "משחק ווב מלא",
        market: 32000,
        popular: true,
        forWho: "משחק מסחרי או גיימיפיקציה רחבה",
        includes: ["כמה שלבים ומכניקות", "גרפיקה ואנימציה מקוריות", "חשבונות שחקן ושמירת התקדמות", "חיבור למועדון לקוחות או CRM"],
        timeline: "6 עד 10 שבועות",
      },
      {
        id: "mobile",
        name: "משחק מובייל",
        market: 75000,
        forWho: "משחק לחנויות עם הכנסות מהמשחק",
        includes: ["משחק לאנדרואיד ו-iOS", "רכישות בתוך המשחק ופרסומות", "מולטיפלייר (אופציונלי)", "אנליטיקה והשקה בחנויות"],
        timeline: "3 עד 6 חודשים",
      },
    ],
    starter: {
      name: "מיני-משחק",
      market: 6000,
      includes: ["משחק פשוט אחד (גלגל מזל, טריוויה או גירוד)", "מותאם למותג ולנייד"],
      note: "דרך זולה לבדוק כמה משחק מגדיל מעורבות לפני פרויקט גדול.",
    },
  },
  {
    slug: "business-automation",
    name: "אוטומציות לעסק",
    short: "אוטומציות",
    icon: "Workflow",
    tiers: [
      {
        id: "single",
        name: "אוטומציה אחת",
        market: 2500,
        forWho: "תהליך ידני אחד שגוזל זמן כל יום",
        includes: ["מיפוי התהליך", "אוטומציה מקצה לקצה", "התראות על תקלות", "חודש תמיכה"],
        timeline: "3 עד 7 ימים",
      },
      {
        id: "pack",
        name: "חבילת אוטומציות",
        market: 7000,
        popular: true,
        forWho: "עסק עם כמה תהליכים חוזרים: לידים, הצעות מחיר, חשבוניות",
        includes: ["עד 5 אוטומציות", "חיבור בין כל הכלים של העסק", "AI שמסווג ומנסח", "דוח חיסכון בשעות"],
        timeline: "2 עד 3 שבועות",
      },
      {
        id: "full",
        name: "אוטומציה מלאה לעסק",
        market: 16000,
        forWho: "עסק שרוצה שהעבודה השוטפת תרוץ לבד",
        includes: ["מיפוי כל התהליכים", "אוטומציות ללא הגבלה בהיקף שסוכם", "סוכן AI תפעולי", "דשבורד ובקרה"],
        timeline: "4 עד 6 שבועות",
      },
    ],
    starter: {
      name: "אוטומציה קטנה",
      market: 1200,
      includes: ["חיבור אחד בין שני כלים (למשל טופס לגיליון ו-WhatsApp)"],
      note: "מתחילים מהתהליך שהכי מעצבן אותך.",
    },
  },
  {
    slug: "api-mcp",
    name: "חיבורי API ושרתי MCP",
    short: "API ו-MCP",
    icon: "Server",
    tiers: [
      {
        id: "single",
        name: "חיבור API",
        market: 4000,
        forWho: "חיבור בין שתי מערכות",
        includes: ["חיבור דו-כיווני בין מערכות", "טיפול בשגיאות וניסיונות חוזרים", "תיעוד", "ניטור"],
        timeline: "עד שבוע",
      },
      {
        id: "mcp",
        name: "שרת MCP",
        market: 12000,
        popular: true,
        forWho: "עסק שרוצה ש-Claude או ChatGPT יעבדו ישירות מול המערכות שלו",
        includes: ["שרת MCP למערכות העסק", "הרשאות ואבטחה", "כלים לקריאה ולפעולה", "התקנה אצל הצוות"],
        timeline: "2 עד 3 שבועות",
      },
      {
        id: "full",
        name: "שכבת אינטגרציה מלאה",
        market: 24000,
        forWho: "ארגון עם כמה מערכות שצריכות לדבר ביניהן ועם AI",
        includes: ["כמה חיבורים ושרתי MCP", "API מרכזי לארגון", "לוגים, ניטור והתראות", "SLA ותחזוקה"],
        timeline: "4 עד 8 שבועות",
      },
    ],
    starter: {
      name: "Webhook פשוט",
      market: 2000,
      includes: ["העברת מידע אוטומטית ממערכת אחת לאחרת"],
      note: "פתרון מהיר לחיבור אחד דחוף.",
    },
  },
  {
    slug: "ai-database",
    name: "חיבור AI למסד נתונים",
    short: "AI למסד נתונים",
    icon: "Database",
    tiers: [
      {
        id: "basic",
        name: "שאלות על הנתונים",
        market: 6000,
        forWho: "מנהל שרוצה לשאול שאלות בעברית ולקבל תשובות מהנתונים",
        includes: ["חיבור מאובטח למסד אחד", "שאלות בעברית חופשית", "הרשאות קריאה בלבד", "טבלאות וגרפים בתשובה"],
        timeline: "עד שבועיים",
      },
      {
        id: "pro",
        name: "עוזר נתונים לצוות",
        market: 14000,
        popular: true,
        forWho: "צוות שעובד עם נתונים כל יום",
        includes: ["כמה מקורות נתונים", "הרשאות לפי משתמש", "דוחות קבועים אוטומטיים", "התראות על חריגות"],
        timeline: "3 עד 4 שבועות",
      },
      {
        id: "full",
        name: "מערכת נתונים חכמה",
        market: 28000,
        forWho: "ארגון שרוצה AI שגם מבצע פעולות על הנתונים",
        includes: ["קריאה וכתיבה מבוקרת", "תהליכי אישור", "יומן פעולות מלא", "התקנה בענן שלך"],
        timeline: "5 עד 8 שבועות",
      },
    ],
    starter: {
      name: "דוח AI חודשי",
      market: 3000,
      includes: ["חיבור למקור נתונים אחד", "דוח חודשי אוטומטי עם תובנות בעברית"],
      note: "טעימה מ-AI על הנתונים שלך בלי פרויקט גדול.",
    },
  },
  {
    slug: "ai-dashboard",
    name: "Dashboard AI",
    short: "Dashboard",
    icon: "BarChart3",
    tiers: [
      {
        id: "basic",
        name: "דשבורד בסיס",
        market: 5000,
        forWho: "בעל עסק שרוצה לראות את המספרים במקום אחד",
        includes: ["עד 3 מקורות נתונים", "מדדים מרכזיים בזמן אמת", "מותאם לנייד"],
        timeline: "עד שבועיים",
      },
      {
        id: "pro",
        name: "דשבורד עם AI",
        market: 12000,
        popular: true,
        forWho: "עסק שרוצה גם הסברים והמלצות, לא רק גרפים",
        includes: ["עד 8 מקורות נתונים", "סיכום AI יומי ושבועי", "התראות חכמות", "הרשאות לפי תפקיד"],
        timeline: "3 עד 4 שבועות",
      },
      {
        id: "full",
        name: "מרכז שליטה",
        market: 24000,
        forWho: "ארגון עם כמה מחלקות וסניפים",
        includes: ["מקורות ללא הגבלה בהיקף שסוכם", "דשבורד לכל מחלקה", "שאלות בעברית על כל הנתונים", "ייצוא ודוחות להנהלה"],
        timeline: "5 עד 8 שבועות",
      },
    ],
    starter: {
      name: "דוח שבועי אוטומטי",
      market: 2000,
      includes: ["המספרים החשובים נשלחים אליך כל שבוע ב-WhatsApp או במייל"],
      note: "רואים את העסק בלי לפתוח 5 מערכות.",
    },
  },
  {
    slug: "custom-ai-systems",
    name: "מערכות AI מותאמות",
    short: "AI מותאם",
    icon: "Brain",
    tiers: [
      {
        id: "agent",
        name: "סוכן AI ייעודי",
        market: 20000,
        forWho: "תהליך אחד שרוצים שסוכן AI יבצע מקצה לקצה",
        includes: ["אפיון ותכנון", "סוכן שמחובר למערכות", "בדיקות ובקרת איכות", "חודשיים תמיכה"],
        timeline: "3 עד 5 שבועות",
      },
      {
        id: "multi",
        name: "צוות סוכנים",
        market: 48000,
        popular: true,
        forWho: "עסק שרוצה כמה סוכנים שעובדים יחד",
        includes: ["כמה סוכנים לתפקידים שונים", "תיאום ביניהם", "ממשק ניהול ובקרה", "אבטחה והרשאות"],
        timeline: "6 עד 10 שבועות",
      },
      {
        id: "enterprise",
        name: "מערכת ארגונית",
        market: 96000,
        forWho: "ארגון עם דרישות אבטחה, רגולציה והיקף",
        includes: ["התקנה בענן הארגון", "SSO ויומני ביקורת", "עמידה בדרישות אבטחת מידע", "SLA וצוות ייעודי"],
        timeline: "3 עד 6 חודשים",
      },
    ],
    starter: {
      name: "פיילוט AI",
      market: 8000,
      includes: ["הוכחת היתכנות על תהליך אחד", "תוצאות ומספרים לפני החלטה"],
      note: "בודקים שזה עובד אצלך לפני שמשקיעים בגדול.",
    },
  },
];

export const pricingBySlug = Object.fromEntries(pricing.map((p) => [p.slug, p])) as Record<string, PricedService>;

export const MAX_INSTALLMENTS = 12;

export type Offer =
  | { kind: "tier"; tier: Tier; price: number; monthly?: number; upgrades: Tier[] }
  | { kind: "starter"; name: string; price: number; monthly?: number; includes: string[]; note: string }
  | { kind: "installments"; tier: Tier; price: number; monthly?: number; perMonth: number; months: number }
  | { kind: "custom" };

/**
 * Finds the best thing we can sell for a budget:
 *  1. the biggest package that fits the one-time budget (and the monthly one, if given);
 *  2. else the starter version, if it fits;
 *  3. else the first package split into up to 12 payments, if a payment fits the budget;
 *  4. else a custom proposal built around the budget.
 */
export function matchBudget(service: PricedService, budget: number, monthlyBudget?: number): Offer {
  if (service.billing === "monthly") return matchMonthly(service, budget);
  const fitsMonthly = (m?: number) => monthlyBudget == null || m == null || ourPrice(m, true) <= monthlyBudget;
  const fitting = service.tiers.filter((t) => ourPrice(t.market) <= budget && fitsMonthly(t.marketMonthly));
  if (fitting.length) {
    const tier = fitting[fitting.length - 1];
    const idx = service.tiers.indexOf(tier);
    return {
      kind: "tier",
      tier,
      price: ourPrice(tier.market),
      monthly: tier.marketMonthly ? ourPrice(tier.marketMonthly, true) : undefined,
      upgrades: service.tiers.slice(idx + 1),
    };
  }
  const s = service.starter;
  if (ourPrice(s.market) <= budget && fitsMonthly(s.marketMonthly)) {
    return {
      kind: "starter",
      name: s.name,
      price: ourPrice(s.market),
      monthly: s.marketMonthly ? ourPrice(s.marketMonthly, true) : undefined,
      includes: s.includes,
      note: s.note,
    };
  }
  const first = service.tiers[0];
  const price = ourPrice(first.market);
  for (const months of [3, 6, MAX_INSTALLMENTS]) {
    const perMonth = Math.ceil(price / months / 10) * 10;
    if (perMonth <= budget) {
      return {
        kind: "installments",
        tier: first,
        price,
        monthly: first.marketMonthly ? ourPrice(first.marketMonthly, true) : undefined,
        perMonth,
        months,
      };
    }
  }
  return { kind: "custom" };
}

/** Retainer services: `budget` is per month; biggest package that fits, else the starter, else custom. */
function matchMonthly(service: PricedService, budget: number): Offer {
  const monthly = (m?: number) => ourPrice(m ?? 0, true);
  const fitting = service.tiers.filter((t) => monthly(t.marketMonthly) <= budget);
  if (fitting.length) {
    const tier = fitting[fitting.length - 1];
    const idx = service.tiers.indexOf(tier);
    return { kind: "tier", tier, price: 0, monthly: monthly(tier.marketMonthly), upgrades: service.tiers.slice(idx + 1) };
  }
  const s = service.starter;
  if (monthly(s.marketMonthly) <= budget)
    return { kind: "starter", name: s.name, price: 0, monthly: monthly(s.marketMonthly), includes: s.includes, note: s.note };
  return { kind: "custom" };
}

/** The lowest package price of a service, for "starting from" links. */
export function startingPrice(service: PricedService): { amount: number; monthly: boolean } {
  const first = service.tiers[0];
  return service.billing === "monthly"
    ? { amount: ourPrice(first.marketMonthly ?? 0, true), monthly: true }
    : { amount: ourPrice(first.market), monthly: false };
}
