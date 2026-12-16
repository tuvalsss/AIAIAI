"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { useInView } from "react-intersection-observer";
import { ArrowLeft, Check, ExternalLink, Globe2, Star } from "lucide-react";

/**
 * "Our clients": real clients only. The logo row lists all of them; the cards
 * below tell, in our words, what we built for the ones with a public project.
 * To add a client's own quote, put it in `quote` (with their approval).
 */
type Client = {
  name: string;
  url?: string;
  latin?: boolean;
  /** onDark: the logo is drawn for a dark background (light theme shows an inverted version). */
  logo?: { src: string; width: number; height: number; onDark?: boolean };
};

const clients: Client[] = [
  { name: "RNT Games", url: "https://rntgames.com", latin: true, logo: { src: "/clients/rnt-games.webp", width: 250, height: 160 } },
  { name: "Esheg Ltd", url: "https://eshegsys.co.il", latin: true, logo: { src: "/clients/esheg.webp", width: 234, height: 160, onDark: true } },
  { name: "אילן בר חנין" },
  { name: "יצחקי גרופ" },
];

const additionalClients: Client[] = [
  { name: "רסקו", url: "https://israsgroup.co.il/אודות/" },
  { name: "ישרס", url: "https://israsgroup.co.il/" },
  { name: "ג.ט.י. – הגן הטכנולוגי ירושלים", url: "https://israsgroup.co.il/אודות/" },
  { name: "עוגן נדל״ן מניב", url: "https://israsgroup.co.il/projects/פארק-עוגן-נתניה/" },
  { name: "דיזיין סנטר", url: "https://www.dandesigncenter.co.il/" },
  { name: "א.ש.י. פרשקובסקי", url: "https://www.prashkovsky.co.il/" },
  { name: "אלון תבור", url: "https://alontavor.com/" },
  { name: "מ.י. דביר" },
  { name: "טרמוסינטקס אחזקות" },
  { name: "קבוצת חבס" },
  { name: "אמירי גן", url: "https://amireygan.com/" },
  { name: "דלויה בניה", url: "https://delouya.co.il/" },
  { name: "אפרים פלינר", url: "https://www.pliner.co.il/" },
  { name: "אוסיף", url: "https://israsgroup.co.il/אודות/" },
  { name: "יצחק אטיאס", url: "https://www.atias.co.il/" },
  { name: "פרוטיאה בכפר", url: "https://proteahomes.co.il/kfar/" },
  { name: "הוד מגדלי על" },
  { name: "ח.י. בלאושטיין" },
  { name: "זברקו", url: "https://zaberko.co.il/" },
  { name: "פלסים", url: "https://plasim.co.il/" },
];

type Story = {
  client: string;
  where: string;
  title: string;
  text: string;
  built: string[];
  url?: string;
  logo?: Client["logo"];
  quote?: string;
  color: string;
};

const stories: Story[] = [
  {
    client: "RNT Games",
    where: "סטודיו למשחקים · ישראל והעולם",
    title: "מרכז שליטה אחד לכל המשחקים",
    text: "ל-RNT Games בנינו דשבורד מנהלים אחד לכל המשחקים שלהם: משתמשים, הכנסות, שלבים, שגיאות ובאגים, הכל במסך אחד בעברית שעובד גם מהטלפון. במקום לקפוץ בין כלים, רואים בדקה איך כל משחק מתפקד.",
    built: ["דשבורד נתונים בזמן אמת", "SDK שמתחבר לכל משחק", "מותאם לנייד"],
    url: "https://rntgames.com",
    logo: clients[0].logo,
    color: "from-fuchsia-500/20 to-violet-600/10",
  },
  {
    client: "א.ש.ג מערכות ממוחשבות",
    where: "חברת מערכות מידע · תל אביב",
    title: "אתר, פורטל לקוחות ו-AI",
    text: "לא.ש.ג בנינו אתר ופורטל לקוחות דו-לשוני, עברית ואנגלית, עם התחברות מאובטחת, ממשק ניהול וחיבורי AI. הלקוחות שלהם מקבלים מקום אחד לכל מה שהם צריכים, והצוות מנהל הכל ממסך אחד.",
    built: ["אתר ופורטל בעברית ובאנגלית", "ממשק ניהול והרשאות", "חיבורי AI מובנים"],
    url: "https://eshegsys.co.il",
    logo: clients[1].logo,
    color: "from-cyan-500/20 to-blue-600/10",
  },
  {
    client: "אילן בר חנין",
    where: "ישראל",
    title: "AI שעובד מול הנתונים של המשרד",
    text: "חיברנו את Claude ישירות למסדי הנתונים של המשרד, דרך שרת MCP שמותקן אצלם ולא יוצא החוצה. שואלים שאלה בעברית ומקבלים תשובה מהנתונים, עם הרשאות לפי משתמש ותיעוד מלא של כל פעולה.",
    built: ["שרת MCP מקומי ומאובטח", "הרשאות לפי משתמש", "יומן ביקורת מלא", "העברת נתונים ממערכת ישנה"],
    color: "from-emerald-500/20 to-teal-600/10",
  },
  {
    client: "יצחקי גרופ",
    where: "ישראל",
    title: "שואלים בעברית, מקבלים תשובה מהמערכת",
    text: "גם ליצחקי גרופ בנינו שרת MCP שמחבר את Claude למערכות ולנתונים של החברה, מותקן אצלם ובשליטה שלהם. הצוות מקבל תשובות ודוחות בשיחה רגילה, בלי לחפש במסכים, וכל משתמש רואה רק את מה שמותר לו.",
    built: ["שרת MCP מותקן אצל הלקוח", "תצוגות ודוחות לפי צורך", "הרשאות ויומן ביקורת"],
    color: "from-amber-500/20 to-orange-600/10",
  },
];

export default function Testimonials() {
  const { ref, inView } = useInView({ threshold: 0.1, triggerOnce: true });

  return (
    <section id="testimonials" aria-labelledby="clients-title" className="relative py-24 overflow-hidden" ref={ref}>
      <div className="absolute inset-0 bg-gradient-to-b from-[#030712] via-[#0a0f1e] to-[#030712]" />
      <div className="absolute inset-0 grid-bg opacity-20" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-yellow-500/10 border border-yellow-500/30 rounded-full px-4 py-2 mb-4">
            <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
            <span className="text-sm text-yellow-300 font-medium">הלקוחות שלנו</span>
          </div>
          <h2 id="clients-title" className="text-4xl md:text-5xl font-black text-white mb-4">
            חלק מלקוחותינו <span className="gradient-text">במשק הישראלי והעולמי</span>
          </h2>
          <p className="text-slate-400 text-lg">חברות ועסקים שכבר עובדים עם מערכות ו-AI שבנינו להם</p>
        </motion.div>

        {/* Logo row */}
        <motion.ul
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.1 }}
          className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5 mb-16 py-6 border-y border-white/5"
        >
          {clients.map((c) => {
            const content = c.logo ? (
              <Image
                src={c.logo.src}
                alt={c.name}
                width={c.logo.width}
                height={c.logo.height}
                sizes="80px"
                className={`h-12 w-auto opacity-80 group-hover:opacity-100 transition-opacity ${c.logo.onDark ? "logo-on-dark" : ""}`}
              />
            ) : (
              <span
                className={`text-lg md:text-xl font-bold text-slate-400 group-hover:text-slate-200 transition-colors ${c.latin ? "tracking-wide" : ""}`}
                dir={c.latin ? "ltr" : undefined}
              >
                {c.name}
              </span>
            );
            return (
              <li key={c.name} className="flex items-center">
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener" className="group" aria-label={`${c.name} (נפתח בחלון חדש)`}>
                    {content}
                  </a>
                ) : (
                  <span className="group">{content}</span>
                )}
              </li>
            );
          })}
        </motion.ul>

        {/* What we built for them */}
        <div className="grid md:grid-cols-2 gap-5">
          {stories.map((s, i) => (
            <motion.article
              key={s.client}
              initial={{ opacity: 0, y: 24 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: 0.2 + i * 0.1 }}
              className="relative glass rounded-3xl p-7 border border-white/10 overflow-hidden flex flex-col"
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${s.color} pointer-events-none`} aria-hidden="true" />
              <div className="relative flex flex-col flex-1">
                <div className="flex items-center justify-between gap-3 mb-5 min-h-12">
                  {s.logo ? (
                    <Image src={s.logo.src} alt={s.client} width={s.logo.width} height={s.logo.height} sizes="80px" className={`h-12 w-auto ${s.logo.onDark ? "logo-on-dark" : ""}`} />
                  ) : (
                    <span className="text-xl font-black text-white">{s.client}</span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 text-left">
                    <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {s.where}
                  </span>
                </div>
                <h3 className="text-xl font-black text-white mb-3">{s.title}</h3>
                {s.quote && <blockquote className="text-white font-medium leading-relaxed mb-3">&ldquo;{s.quote}&rdquo;</blockquote>}
                <p className="text-slate-300 leading-relaxed">{s.text}</p>
                <ul className="mt-5 space-y-1.5 flex-1">
                  {s.built.map((b) => (
                    <li key={b} className="flex items-start gap-2 text-sm text-slate-300">
                      <Check className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
                      {b}
                    </li>
                  ))}
                </ul>
                {s.url && (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener"
                    className="mt-6 inline-flex items-center gap-1.5 text-sm text-cyan-300 hover:text-cyan-200"
                  >
                    לאתר של {s.client}
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </motion.article>
          ))}
        </div>

        <div id="client-directory" className="mx-auto mt-12 max-w-5xl scroll-mt-28">
          <h3 id="additional-clients-title" className="mb-3 text-center text-base font-semibold text-white">
            לקוחות נוספים
          </h3>
          <ul aria-labelledby="additional-clients-title" className="grid grid-cols-2 gap-x-4 gap-y-1 text-center text-sm leading-6 text-slate-300 sm:grid-cols-3 lg:grid-cols-4">
            {additionalClients.map(({ name, url }) => (
              <li key={name}>
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block rounded-sm px-1 underline decoration-current/40 underline-offset-4 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                    {name}
                  </a>
                ) : (
                  <span>{name}</span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="text-center mt-12">
          <a href="#contact" className="inline-flex items-center gap-2 text-cyan-300 hover:text-cyan-200 font-semibold">
            רוצה להיות הלקוח הבא? בוא נדבר
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
