type Client = { name: string; url?: string };

const clients: Client[] = [
  { name: "RNT Games", url: "https://rntgames.com" },
  { name: "Esheg Ltd", url: "https://eshegsys.co.il" },
  { name: "רסקו", url: "https://israsgroup.co.il/אודות/" },
  { name: "ישרס", url: "https://israsgroup.co.il/" },
  { name: "ג.ט.י. – הגן הטכנולוגי ירושלים", url: "https://israsgroup.co.il/אודות/" },
  { name: "עוגן נדל״ן מניב", url: "https://israsgroup.co.il/projects/פארק-עוגן-נתניה/" },
  { name: "דיזיין סנטר", url: "https://www.dandesigncenter.co.il/" },
  { name: "משרד עו״ד אילן בר חנין" },
  { name: "דניאל יצחקי – קבוצת יצחקי", url: "https://itzhaki.co.il/" },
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

export default function Testimonials() {
  return (
    <section id="testimonials" aria-labelledby="clients-title" className="relative py-16">
      <div className="absolute inset-0 bg-gradient-to-b from-[#030712] via-[#0a0f1e] to-[#030712]" />
      <div id="client-directory" className="relative mx-auto max-w-5xl scroll-mt-28 px-4 sm:px-6">
        <h2 id="clients-title" className="mb-6 text-center text-2xl font-bold text-white">
          הלקוחות שלנו
        </h2>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-center text-sm leading-6 text-slate-300 sm:grid-cols-3 lg:grid-cols-4">
          {clients.map(({ name, url }) => (
            <li key={name}>
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className="inline-block rounded-sm px-1 underline decoration-current/40 underline-offset-4 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                  <bdi>{name}</bdi>
                </a>
              ) : (
                <bdi>{name}</bdi>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
