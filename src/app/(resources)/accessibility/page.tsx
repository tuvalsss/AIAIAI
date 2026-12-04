import type { Metadata } from "next";
import { PHONE_DISPLAY, PHONE_E164, WHATSAPP_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "הצהרת נגישות",
  description: "הצהרת הנגישות של אתר 3AI: רמת ההתאמה, ההתאמות שבוצעו, מגבלות ידועות ודרכי פנייה בנושא נגישות.",
  alternates: { canonical: "/accessibility" },
};

const UPDATED = "דצמבר 2026";

export default function AccessibilityPage() {
  return (
    <div dir="rtl" className="min-h-screen bg-[#030712]">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-slate-300 leading-relaxed">
        <h1 className="text-3xl md:text-4xl font-black text-white mb-2">הצהרת נגישות</h1>
        <p className="text-sm text-slate-500 mb-10">עודכן לאחרונה: {UPDATED}</p>

        <Section title="המחויבות שלנו">
          <p>
            3AI רואה חשיבות בכך שהאתר יהיה נגיש לכל אדם, כולל אנשים עם מוגבלות. אנחנו פועלים להתאים את האתר לתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות
            לשירות), התשע&quot;ג-2013, ולתקן הישראלי ת&quot;י 5568, המבוסס על הנחיות WCAG 2.1 ברמה AA.
          </p>
        </Section>

        <Section title="מה עשינו באתר">
          <ul className="list-disc pr-6 space-y-1.5">
            <li>האתר בנוי בשפת HTML סמנטית, עם כותרות במבנה היררכי, כדי שקוראי מסך יוכלו לנווט בו.</li>
            <li>קישור &quot;דלג לתוכן הראשי&quot; בתחילת כל עמוד.</li>
            <li>אפשר לנווט באתר בעזרת המקלדת בלבד, עם סימון פוקוס נראה.</li>
            <li>לכפתורים, לתפריטים ולשדות הטופס יש תוויות ותיאורים לקוראי מסך.</li>
            <li>ניגודיות צבעים גבוהה בין הטקסט לרקע.</li>
            <li>האתר מותאם לתצוגה בנייד, בטאבלט ובמחשב, ותומך בהגדלת טקסט בדפדפן עד 200%.</li>
            <li>לתמונות משמעותיות יש טקסט חלופי. תמונות ואנימציות קישוטיות מוסתרות מקוראי מסך.</li>
            <li>מי שהגדיר במכשיר &quot;הפחתת תנועה&quot; לא יראה את אנימציית הרקע.</li>
            <li>הודעות שגיאה בטופס יצירת הקשר מוצגות בטקסט ולא רק בצבע.</li>
          </ul>
        </Section>

        <Section title="מגבלות ידועות">
          <p className="mb-3">למרות המאמצים, ייתכן שחלקים באתר עדיין אינם נגישים במלואם:</p>
          <ul className="list-disc pr-6 space-y-1.5">
            <li>הדמו האינטראקטיבי של הצ&apos;אט מציג תשובות מונפשות שייתכן שלא כל קוראי המסך מקריאים בצורה מיטבית.</li>
            <li>תכנים ושירותים של צד שלישי (כמו WhatsApp) כפופים לנגישות של אותם ספקים.</li>
          </ul>
          <p className="mt-3">אם נתקלת בבעיה, נשמח לדעת ולתקן.</p>
        </Section>

        <Section title="הסדרי נגישות פיזיים">
          <p>3AI פועלת באופן מקוון ואינה מקיימת קבלת קהל במשרד. פגישות מתקיימות בשיחת וידאו, בטלפון או בבית הלקוח לפי בקשה.</p>
        </Section>

        <Section title="פנייה בנושא נגישות">
          <p className="mb-3">
            נתקלת בבעיית נגישות או צריך את המידע באתר בפורמט אחר? אפשר לפנות אלינו ונחזור תוך 3 ימי עסקים לכל היותר:
          </p>
          <ul className="space-y-1.5">
            <li>
              רכזת הנגישות: <strong className="text-white">דר ג&apos;רבי</strong>
            </li>
            <li>
              טלפון:{" "}
              <a href={`tel:${PHONE_E164}`} className="text-cyan-400 hover:underline" dir="ltr">
                {PHONE_DISPLAY}
              </a>
            </li>
            <li>
              WhatsApp:{" "}
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">
                שליחת הודעה
              </a>
            </li>
          </ul>
          <p className="mt-3 text-sm text-slate-400">כדי שנוכל לטפל מהר, ציין באיזה עמוד הייתה הבעיה, מה ניסית לעשות ובאיזה דפדפן או טכנולוגיה מסייעת השתמשת.</p>
        </Section>
      </article>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-xl font-black text-white mb-3">{title}</h2>
      {children}
    </section>
  );
}
