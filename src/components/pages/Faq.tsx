export default function Faq({ faqs }: { faqs: { q: string; a: string }[] }) {
  return (
    <div className="space-y-3">
      {faqs.map((f) => (
        <details key={f.q} className="group glass rounded-xl border border-white/10 p-5 open:border-cyan-500/30">
          <summary className="cursor-pointer list-none flex justify-between items-center gap-4 font-bold text-white">
            {f.q}
            <span className="text-cyan-400 transition-transform group-open:rotate-45 text-xl leading-none" aria-hidden>
              +
            </span>
          </summary>
          <p className="mt-3 text-slate-300 leading-relaxed">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
