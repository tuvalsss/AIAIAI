import Image from "next/image";

/**
 * Small "our clients" row. A client shows its logo when we have the file,
 * otherwise its name as text. Kept quiet on purpose so it reads as a
 * credential, not an ad.
 */
type Client = {
  name: string;
  url?: string;
  latin?: boolean;
  logo?: { src: string; width: number; height: number };
};

const clients: Client[] = [
  { name: "RNT Games", url: "https://rntgames.com", latin: true, logo: { src: "/clients/rnt-games.webp", width: 250, height: 160 } },
  { name: "Esheg Ltd", url: "https://eshegsys.co.il", latin: true, logo: { src: "/clients/esheg.webp", width: 234, height: 160 } },
  { name: "אילן בר חנין" },
  { name: "יצחקי גרופ" },
  { name: "ישרס", url: "https://www.israsgroup.co.il" },
];

export default function ClientsStrip() {
  return (
    <section aria-labelledby="clients-title" className="relative bg-[#030712] border-y border-white/5 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center gap-5 md:gap-10">
        <h2 id="clients-title" className="text-xs font-semibold tracking-wide text-slate-500 shrink-0">
          הלקוחות שלנו
        </h2>
        <ul className="flex flex-wrap items-center justify-center md:justify-start gap-x-9 gap-y-4">
          {clients.map((c) => {
            const content = c.logo ? (
              <Image
                src={c.logo.src}
                alt={c.name}
                width={c.logo.width}
                height={c.logo.height}
                sizes="64px"
                className="h-11 w-auto opacity-80 group-hover:opacity-100 transition-opacity"
              />
            ) : (
              <span
                className={`text-base md:text-lg font-bold text-slate-400 group-hover:text-slate-200 transition-colors ${c.latin ? "tracking-wide" : ""}`}
                dir={c.latin ? "ltr" : undefined}
              >
                {c.name}
              </span>
            );
            return (
              <li key={c.name} className="flex items-center">
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener" className="group" aria-label={c.logo ? `${c.name} (נפתח בחלון חדש)` : undefined}>
                    {content}
                  </a>
                ) : (
                  <span className="group">{content}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
