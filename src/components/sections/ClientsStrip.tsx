/**
 * Small "clients & partners" row. Names only (as text) until logo files are
 * provided; kept quiet on purpose so it reads as a credential, not an ad.
 */
const clients: { name: string; url?: string; partner?: boolean; latin?: boolean }[] = [
  { name: "RNT Games", url: "https://rntgames.com", partner: true, latin: true },
  { name: "Esheg Ltd", latin: true },
  { name: "אילן בר חנין" },
  { name: "יצחקי גרופ" },
  { name: "ישרס" },
];

export default function ClientsStrip() {
  return (
    <section aria-labelledby="clients-title" className="relative bg-[#030712] border-y border-white/5 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center gap-5 md:gap-10">
        <h2 id="clients-title" className="text-xs font-semibold tracking-wide text-slate-500 shrink-0">
          לקוחות ושותפים
        </h2>
        <ul className="flex flex-wrap items-center justify-center md:justify-start gap-x-8 gap-y-3">
          {clients.map((c) => {
            const label = (
              <span className={`text-base md:text-lg font-bold text-slate-400 ${c.latin ? "tracking-wide" : ""}`} dir={c.latin ? "ltr" : undefined}>
                {c.name}
              </span>
            );
            return (
              <li key={c.name} className="flex items-center gap-2">
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener" className="hover:text-white [&>span]:hover:text-slate-200 transition-colors">
                    {label}
                  </a>
                ) : (
                  label
                )}
                {c.partner && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-cyan-500/30 text-cyan-300">שותפים</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
