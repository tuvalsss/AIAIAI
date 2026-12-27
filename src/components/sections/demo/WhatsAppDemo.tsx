"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Camera, ChevronRight, Lock, Mic, Phone, Plus, Reply, SendHorizontal, Sticker, Video } from "lucide-react";
import type { ChatMsg } from "@/lib/demo-engine";
import { trackDemo } from "@/lib/analytics";
import { hhmm, streamChat, useClock, useMounted } from "./stream";

/**
 * The live WhatsApp demo, drawn like WhatsApp on an iPhone in dark mode:
 * the visitor is the customer (green bubbles, on the left in Hebrew) and
 * 3AI's customer-service bot answers (grey bubbles, on the right).
 */

type Msg = { id: number; from: "user" | "bot"; text: string; time: string; read?: boolean };

const WELCOME =
  "היי! 👋 כאן ה-AI של 3AI, בוט שירות הלקוחות.\nאני זמין 24/7, עונה בעברית, ויכול לספר לך על השירותים, על המחירים ועל איך מחברים AI למערכות של העסק שלך.\nבמה אפשר לעזור?";

/** WhatsApp Business allows up to three reply buttons on a message. */
const REPLY_BUTTONS = ["מה השירותים שלכם?", "כמה עולה בוט WhatsApp?", "אפשר לחבר ל-CRM שלי?"];

// WhatsApp's dark-mode palette.
const WA = {
  bg: "#0b141a",
  bar: "#0b141a",
  in: "#202c33",
  out: "#005c4b",
  text: "#e9edef",
  meta: "#8696a0",
  link: "#53bdeb",
  green: "#25d366",
};

/** The chat wallpaper: faint line doodles, like WhatsApp's default dark background. */
const WALLPAPER = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160' fill='none' stroke='#ffffff' stroke-opacity='0.05' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'>
  <path d='M18 22h22a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H28l-7 6v-6h-3a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6z'/>
  <path d='M104 18l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z'/>
  <path d='M70 70c-4-6-14-4-14 4 0 7 14 14 14 14s14-7 14-14c0-8-10-10-14-4z'/>
  <circle cx='128' cy='86' r='10'/><path d='M124 84h.01M132 84h.01M124 90c2 2 6 2 8 0'/>
  <path d='M22 104h18v14H22zM26 104v-4a5 5 0 0 1 10 0v4'/>
  <path d='M92 122l12-4v20l-12-4zM86 122h6v12h-6z'/>
  <path d='M140 132l6 6M146 132l-6 6'/><circle cx='50' cy='140' r='3'/><circle cx='150' cy='40' r='2'/>
  <path d='M60 22v12a5 5 0 0 0 10 0V22'/>
</svg>`,
)}")`;

function Ticks({ read }: { read?: boolean }) {
  return (
    <svg viewBox="0 0 18 11" width="17" height="11" aria-label={read ? "נקרא" : "נשלח"} style={{ color: read ? WA.link : WA.meta }}>
      <path fill="currentColor" d="M12.3.7 5.2 8.6 2 5.6.8 6.8l4.5 4.1L13.5 1.8zM16.4.7 9.3 8.6l-.9-.8-1.2 1.2 2.2 2 8.2-9.2z" />
    </svg>
  );
}

/** The little hook at the bottom corner of the last bubble in a group (iOS style). */
function Tail({ side, color }: { side: "right" | "left"; color: string }) {
  return (
    <svg
      viewBox="0 0 12 18"
      width="12"
      height="18"
      aria-hidden="true"
      className="absolute bottom-0"
      style={side === "right" ? { right: -7 } : { left: -7, transform: "scaleX(-1)" }}
    >
      <path d="M0 0C1 10 6 16 12 18H0z" fill={color} />
    </svg>
  );
}

function Bubble({ m, tail, showTime, wide }: { m: Msg; tail: boolean; showTime: boolean; wide?: boolean }) {
  const mine = m.from === "user";
  const color = mine ? WA.out : WA.in;
  return (
    <div
      className={`relative ${wide ? "w-full" : "max-w-[82%]"} px-2.5 pt-1.5 pb-2 text-[15px] leading-[1.35] shadow-[0_1px_0.5px_rgba(0,0,0,0.13)] ${
        mine ? `rounded-[18px] ${tail ? "rounded-bl-[5px]" : ""}` : `rounded-[18px] ${tail ? "rounded-br-[5px]" : ""}`
      } ${wide ? "rounded-b-[5px]" : ""}`}
      style={{ background: color, color: WA.text }}
    >
      <p className="whitespace-pre-wrap break-words" dir="auto">
        <span translate={mine ? "no" : undefined}>{m.text}</span>
        {/* Room for the time at the end of the last line, as WhatsApp does. */}
        <span className={`inline-block ${mine ? "w-[62px]" : "w-[42px]"}`} aria-hidden="true" />
      </p>
      <span className="absolute bottom-1 left-2.5 flex items-center gap-1 text-[11px] leading-none" dir="ltr" style={{ color: mine ? "rgba(233,237,239,0.6)" : WA.meta }}>
        {showTime ? m.time : ""}
        {mine && <Ticks read={m.read} />}
      </span>
      {tail && <Tail side={mine ? "left" : "right"} color={color} />}
    </div>
  );
}

function StatusBar({ time }: { time: string }) {
  return (
    <div className="flex items-center justify-between px-7 pt-3 pb-1.5 text-white text-[15px] font-semibold" dir="rtl">
      <span className="tabular-nums w-14">{time}</span>
      <span className="flex items-center gap-1.5" dir="ltr" aria-hidden="true">
        <span className="flex items-end gap-[2px] h-3">
          {[4, 6, 8, 11].map((h) => (
            <span key={h} className="w-[3px] rounded-sm bg-white" style={{ height: h }} />
          ))}
        </span>
        <span className="text-[13px]">5G</span>
        <span className="relative w-[25px] h-[12px] rounded-[4px] border border-white/40 p-[1.5px]">
          <span className="block h-full w-[78%] rounded-[2px] bg-white" />
          <span className="absolute -right-[3px] top-[3.5px] w-[2px] h-[4px] rounded-r bg-white/40" />
        </span>
      </span>
    </div>
  );
}

export default function WhatsAppDemo() {
  const mounted = useMounted();
  const clock = useClock();
  const [welcomeTime] = useState(() => hhmm());
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const idRef = useRef(1);

  // Keep the newest message in view, scrolling the chat only (never the page).
  useEffect(() => {
    const el = boxRef.current;
    if (el && messages.length) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || busy) return;
      setBusy(true);
      setInput("");
      const userMsg: Msg = { id: idRef.current++, from: "user", text, time: hhmm() };
      const history: ChatMsg[] = [
        { role: "assistant", content: WELCOME },
        ...messages.map((m) => ({ role: m.from === "user" ? ("user" as const) : ("assistant" as const), content: m.text })),
        { role: "user", content: text },
      ];
      setMessages((prev) => [...prev, userMsg]);
      trackDemo("whatsapp");

      // Seen, then "typing…", like a real chat.
      await new Promise((r) => setTimeout(r, 450));
      setMessages((prev) => prev.map((m) => (m.from === "user" ? { ...m, read: true } : m)));
      setTyping(true);

      const botId = idRef.current++;
      let botText = "";
      let started = false;
      const outcome = await streamChat({ demo: "whatsapp", messages: history }, (chunk) => {
        botText += chunk;
        if (!started) {
          started = true;
          setTyping(false);
          setMessages((prev) => [...prev, { id: botId, from: "bot", text: botText, time: hhmm() }]);
        } else {
          setMessages((prev) => prev.map((m) => (m.id === botId ? { ...m, text: botText } : m)));
        }
      });
      if (!outcome.ok) setMessages((prev) => [...prev, { id: botId, from: "bot", text: outcome.notice, time: hhmm() }]);
      setTyping(false);
      setBusy(false);
      inputRef.current?.focus({ preventScroll: true });
    },
    [busy, messages],
  );

  const all: Msg[] = [{ id: 0, from: "bot", text: WELCOME, time: welcomeTime }, ...messages];
  const usedButtons = messages.length > 0;

  return (
    <div
      className="theme-lock mx-auto w-full max-w-[400px] h-[640px] rounded-[34px] sm:rounded-[46px] bg-[#050505] p-[6px] sm:p-[10px] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.7)] ring-1 ring-white/10"
      dir="rtl"
    >
      <div className="relative h-full rounded-[28px] sm:rounded-[36px] overflow-hidden flex flex-col" style={{ background: WA.bg }}>
        <StatusBar time={mounted ? clock : ""} />

        {/* Chat header */}
        <div className="flex items-center gap-2.5 px-3 pb-2.5 border-b border-white/[0.06] flex-shrink-0" style={{ background: WA.bar }}>
          <span className="w-9 h-9 rounded-full bg-white/[0.08] flex items-center justify-center flex-shrink-0" aria-hidden="true">
            <ChevronRight className="w-5 h-5 text-white" />
          </span>
          <Image src="/logo.png" alt="" width={40} height={40} className="w-10 h-10 rounded-full bg-white object-contain flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-[16px] font-semibold text-white truncate leading-tight">ה-AI של 3AI</div>
            <div className="text-[12px] truncate leading-tight mt-0.5" style={{ color: typing ? WA.green : WA.meta }}>
              {typing ? "מקליד/ה…" : "בוט שירות לקוחות"}
            </div>
          </div>
          <span className="flex items-center gap-4 rounded-full bg-white/[0.08] px-3.5 py-2 flex-shrink-0" aria-hidden="true">
            <Video className="w-5 h-5 text-white" />
            <Phone className="w-[18px] h-[18px] text-white" />
          </span>
        </div>

        {/* Messages */}
        <div
          ref={boxRef}
          className="flex-1 min-h-0 overflow-y-auto px-3 py-3"
          style={{ backgroundColor: WA.bg, backgroundImage: WALLPAPER }}
          aria-live="polite"
        >
          <div className="flex justify-center mb-2">
            <span className="rounded-lg px-3 py-1 text-[12px] font-medium" style={{ background: "#182229", color: WA.text }}>
              היום
            </span>
          </div>
          <div className="flex justify-center mb-3">
            <span className="max-w-[88%] rounded-lg px-3 py-1.5 text-[11.5px] leading-snug text-center" style={{ background: "#182229", color: "#ffd279" }}>
              <Lock className="inline w-3 h-3 -mt-0.5 ml-1" />
              העסק הזה משתמש ב-AI כדי לענות להודעות. אפשר לבקש נציג אנושי בכל רגע.
            </span>
          </div>

          {all.map((m, i) => {
            const next = all[i + 1];
            const last = !next || next.from !== m.from;
            const gap = i > 0 && all[i - 1].from !== m.from ? "mt-2.5" : "mt-[3px]";
            return (
              <div key={m.id} className={`${gap} flex ${m.from === "user" ? "justify-end" : "justify-start"} animate-[fadeUp_.2s_ease-out]`}>
                {m.id === 0 ? (
                  <div className="flex flex-col max-w-[82%]">
                    <Bubble m={m} tail={false} showTime={mounted} wide />
                    {/* WhatsApp Business reply buttons */}
                    <div className="mt-[2px] flex flex-col gap-[2px]">
                      {REPLY_BUTTONS.map((b, j) => (
                        <button
                          key={b}
                          onClick={() => send(b)}
                          disabled={busy || usedButtons}
                          className={`flex items-center justify-center gap-1.5 py-2 text-[14px] font-medium transition-opacity disabled:cursor-default ${
                            j === REPLY_BUTTONS.length - 1 ? "rounded-b-[18px] rounded-t-[5px]" : "rounded-[5px]"
                          } ${usedButtons ? "opacity-50" : "hover:brightness-110"}`}
                          style={{ background: WA.in, color: WA.link }}
                        >
                          <Reply className="w-4 h-4" />
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Bubble m={m} tail={last} showTime />
                )}
              </div>
            );
          })}

          {typing && (
            <div className="mt-2.5 flex justify-start">
              <div className="relative rounded-[18px] rounded-br-[5px] px-3.5 py-3 flex gap-1" style={{ background: WA.in }} aria-label="מקליד">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="w-2 h-2 rounded-full animate-bounce" style={{ background: WA.meta, animationDelay: `${d * 0.15}s` }} />
                ))}
                <Tail side="right" color={WA.in} />
              </div>
            </div>
          )}
        </div>

        {/* Input bar, laid out like WhatsApp on iOS */}
        <div className="flex items-center gap-2 px-2.5 pt-2 pb-1 flex-shrink-0" style={{ background: WA.bar }} dir="ltr">
          <span className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center flex-shrink-0" aria-hidden="true">
            <Plus className="w-5 h-5 text-white" />
          </span>
          <div className="flex-1 flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] pl-3 pr-3 h-10 min-w-0 focus-within:border-white/35 transition-colors">
            <Sticker className="w-5 h-5 text-white/80 flex-shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send(input)}
              dir="rtl"
              placeholder="הודעה"
              aria-label="כתוב הודעה לבוט"
              maxLength={500}
              className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-white/40 outline-none focus-visible:outline-0 caret-[#25d366]"
            />
          </div>
          {input.trim() ? (
            <button
              onClick={() => send(input)}
              disabled={busy}
              aria-label="שליחה"
              className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 disabled:opacity-60"
              style={{ background: WA.green }}
            >
              <SendHorizontal className="w-5 h-5 text-[#0b141a]" />
            </button>
          ) : (
            <>
              <span className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center flex-shrink-0" aria-hidden="true">
                <Camera className="w-5 h-5 text-white" />
              </span>
              <span className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: WA.green }} aria-hidden="true">
                <Mic className="w-5 h-5 text-[#0b141a]" />
              </span>
            </>
          )}
        </div>
        {/* iOS home indicator */}
        <div className="flex justify-center pt-2 pb-2 flex-shrink-0" style={{ background: WA.bar }} aria-hidden="true">
          <span className="w-32 h-[5px] rounded-full bg-white/80" />
        </div>
      </div>
    </div>
  );
}

