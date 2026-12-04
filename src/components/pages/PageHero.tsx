import Link from "next/link";

export default function PageHero({
  crumbs,
  title,
  lead,
  color = "from-cyan-500 to-violet-600",
  children,
}: {
  crumbs: { href: string; label: string }[];
  title: string;
  lead: string;
  color?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden">
      <div className={`absolute inset-0 bg-gradient-to-br ${color} opacity-20`} />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[#030712]" />
      <div className="absolute inset-0 grid-bg opacity-10" />
      <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-12">
        <nav aria-label="פירורי לחם" className="text-sm text-slate-400 mb-6 flex flex-wrap gap-2">
          {crumbs.map((c, i) => (
            <span key={c.href} className="flex gap-2">
              {i > 0 && <span aria-hidden>‹</span>}
              <Link href={c.href} className="hover:text-cyan-400">
                {c.label}
              </Link>
            </span>
          ))}
        </nav>
        <h1 className="text-3xl md:text-5xl font-black text-white leading-tight mb-5">{title}</h1>
        <p className="text-lg md:text-xl text-slate-300 leading-relaxed max-w-3xl">{lead}</p>
        {children}
      </div>
    </div>
  );
}
