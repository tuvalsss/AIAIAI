"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, RotateCcw, User } from "lucide-react";

/**
 * A short scripted example of a service in action, played line by line inside
 * the service window: a WhatsApp-style chat, or a flow of system steps.
 * The content is illustrative and says so.
 */

export type ExampleLine = { from: "user" | "bot" | "sys"; text: string };
export type ServiceExampleData = {
  /** "chat": WhatsApp look. "agent": AI assistant with tool calls. "flow": automation steps. */
  kind: "chat" | "agent" | "flow";
  title: string;
  lines: ExampleLine[];
};

const DELAY = { user: 900, bot: 1300, sys: 750 };

export default function ServiceExample({ example }: { example: ServiceExampleData }) {
  const [run, setRun] = useState(0);
  // A new key replays the example from the start.
  return <Player key={run} example={example} onReplay={() => setRun((r) => r + 1)} />;
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Player({ example, onReplay }: { example: ServiceExampleData; onReplay: () => void }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? example.lines.length : 0));
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (shown >= example.lines.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 500 : DELAY[example.lines[shown].from]);
    return () => clearTimeout(t);
  }, [shown, example]);

  // Keep the newest line in view inside the box only (never scroll the page).
  useEffect(() => {
    const el = boxRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [shown]);

  const done = shown >= example.lines.length;
  const typing = !done && shown > 0 && example.lines[shown]?.from === "bot";
  const isChat = example.kind === "chat";

  return (
    <div className="theme-lock rounded-2xl border border-white/10 overflow-hidden">
      <div className={`flex items-center justify-between gap-2 px-4 py-2.5 ${isChat ? "bg-[#075e54]" : "bg-gradient-to-r from-[#0d1b3e] to-[#1e1040]"}`}>
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${isChat ? "bg-white/20" : "bg-gradient-to-br from-cyan-500 to-violet-600"}`}>
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">{example.title}</div>
            <div className="text-[10px] text-white/70">{done ? "דוגמה להמחשה" : isChat ? "מקליד…" : "עובד…"}</div>
          </div>
        </div>
        <button
          onClick={onReplay}
          className="flex items-center gap-1 text-[11px] text-white/80 hover:text-white bg-white/10 hover:bg-white/20 rounded-full px-2.5 py-1 flex-shrink-0"
          aria-label="הפעל את הדוגמה מחדש"
        >
          <RotateCcw className="w-3 h-3" /> שוב
        </button>
      </div>

      <div
        ref={boxRef}
        className={`h-64 overflow-y-auto p-3 space-y-2 ${isChat ? "bg-[#0b141a]" : "bg-[#060a16]"}`}
        aria-live="polite"
      >
        {example.lines.slice(0, shown).map((l, i) => (
          <Line key={i} line={l} kind={example.kind} />
        ))}
        {typing && (
          <div className="flex justify-end">
            <div className="rounded-2xl rounded-tl-sm bg-[#202c33] px-3 py-2 flex gap-1" aria-label="מקליד">
              {[0, 1, 2].map((d) => (
                <span key={d} className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: `${d * 0.15}s` }} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Line({ line, kind }: { line: ExampleLine; kind: ServiceExampleData["kind"] }) {
  const base = "max-w-[85%] text-[13px] leading-relaxed whitespace-pre-line animate-[fadeUp_.25s_ease-out]";
  if (line.from === "sys")
    return (
      <div className="flex justify-center">
        <div
          dir="auto"
          className={`${base} max-w-full text-[11px] rounded-lg ${/^[A-Za-z]/.test(line.text) ? "font-mono" : ""} px-2.5 py-1.5 border ${
            kind === "flow" ? "bg-cyan-500/10 border-cyan-500/20 text-cyan-200" : "bg-white/[0.04] border-white/10 text-slate-400"
          }`}
        >
          {line.text}
        </div>
      </div>
    );
  // RTL: the customer writes from the right, the business's AI answers from the left.
  if (line.from === "user")
    return (
      <div className="flex justify-start items-end gap-1.5">
        {kind !== "chat" && <User className="w-4 h-4 text-slate-500 mb-1 flex-shrink-0" />}
        <div className={`${base} rounded-2xl rounded-tr-sm px-3 py-2 text-white ${kind === "chat" ? "bg-[#005c4b]" : "bg-white/10"}`}>{line.text}</div>
      </div>
    );
  return (
    <div className="flex justify-end items-end gap-1.5">
      <div className={`${base} rounded-2xl rounded-tl-sm px-3 py-2 text-slate-100 ${kind === "chat" ? "bg-[#202c33]" : "bg-gradient-to-br from-cyan-500/15 to-violet-500/15 border border-cyan-500/20"}`}>
        {line.text}
      </div>
      {kind !== "chat" && <Bot className="w-4 h-4 text-cyan-400 mb-1 flex-shrink-0" />}
    </div>
  );
}
