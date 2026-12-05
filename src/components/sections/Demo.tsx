"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useInView } from "react-intersection-observer";
import { MessageSquare, Sparkles, Target, Wifi, Zap, Database, ShieldCheck, Plug } from "lucide-react";
import WhatsAppDemo from "./demo/WhatsAppDemo";
import LeadsDemo from "./demo/LeadsDemo";
import ContentDemo from "./demo/ContentDemo";

// ─── Main Demo Section ────────────────────────────────────────────
const TABS = [
  {
    id: "whatsapp",
    label: "בוט WhatsApp",
    sublabel: "שוחח עם AI אמיתי",
    icon: MessageSquare,
    color: "text-green-400",
    bg: "from-green-500/20 to-emerald-600/10",
    border: "border-green-500/30",
  },
  {
    id: "leads",
    label: "ניתוח לידים AI",
    sublabel: "ציון + המלצות מיידיות",
    icon: Target,
    color: "text-cyan-400",
    bg: "from-cyan-500/20 to-blue-600/10",
    border: "border-cyan-500/30",
  },
  {
    id: "content",
    label: "יוצר תוכן AI",
    sublabel: "הודעות שיווקיות חכמות",
    icon: Sparkles,
    color: "text-violet-400",
    bg: "from-violet-500/20 to-purple-600/10",
    border: "border-violet-500/30",
  },
];

export default function Demo() {
  const [activeTab, setActiveTab] = useState("whatsapp");
  const { ref, inView } = useInView({ threshold: 0.1, triggerOnce: true });

  // A service window can ask for a specific demo ("show me an example").
  useEffect(() => {
    const onOpen = (e: Event) => {
      const tab = (e as CustomEvent<string>).detail;
      if (TABS.some((t) => t.id === tab)) setActiveTab(tab);
    };
    window.addEventListener("demo:open", onOpen);
    return () => window.removeEventListener("demo:open", onOpen);
  }, []);

  return (
    <section id="demo" className="relative py-24 overflow-hidden" ref={ref}>
      <div className="absolute inset-0 bg-gradient-to-b from-[#030712] via-[#080d1a] to-[#030712]" />
      <div className="absolute inset-0 grid-bg opacity-30" />
      <div className="hidden md:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-violet-900/8 rounded-full blur-[150px] pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 bg-green-500/10 border border-green-500/30 rounded-full px-4 py-2 mb-4">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <Wifi className="w-4 h-4 text-green-400" />
            <span className="text-sm text-green-300 font-medium">דמו חי עם Claude AI. תנסה עכשיו</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-black text-white mb-4">
            AI שעובד{" "}
            <span className="gradient-text">בזמן אמת</span>
          </h2>
          <p className="text-slate-400 text-lg max-w-xl mx-auto">
            אותו מנוע שאנחנו מחברים ל-WhatsApp, ל-CRM ולמסד הנתונים של הלקוחות שלנו. תכתוב, תשאל, ותראה בעצמך.
          </p>
        </motion.div>

        {/* Tab selector */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.2 }}
          className="flex justify-center gap-3 mb-8 flex-wrap"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl font-medium text-sm transition-all duration-300 ${
                activeTab === tab.id
                  ? `bg-gradient-to-r ${tab.bg} border ${tab.border} text-white shadow-lg`
                  : "text-slate-400 hover:text-white hover:bg-white/5 border border-transparent"
              }`}
            >
              <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? tab.color : ""}`} />
              <div className="text-right">
                <div className="font-semibold leading-none">{tab.label}</div>
                {activeTab === tab.id && (
                  <div className="text-[10px] opacity-70 mt-0.5">{tab.sublabel}</div>
                )}
              </div>
            </button>
          ))}
        </motion.div>

        {/* Demo Container: each demo in the frame people know it from */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.3 }}
          id="demo-box"
          className="max-w-xl mx-auto"
        >
          <AnimatePresence mode="wait">
            {activeTab === "whatsapp" && (
              <motion.div key="wa" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <WhatsAppDemo />
              </motion.div>
            )}
            {activeTab !== "whatsapp" && (
              <motion.div
                key={activeTab}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="theme-lock h-[640px] rounded-2xl border border-white/10 bg-[#080c18] overflow-hidden shadow-[0_30px_80px_-30px_rgba(0,0,0,0.7)]"
              >
                {activeTab === "leads" ? <LeadsDemo /> : <ContentDemo />}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Below demo note */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={inView ? { opacity: 1 } : {}}
            transition={{ delay: 0.6 }}
            className="mt-4 text-center"
          >
            <p className="text-xs text-slate-500">
              מופעל על ידי <span className="text-cyan-400 font-medium">Claude AI</span> של Anthropic. בפרויקט אמיתי הסוכן מחובר גם למערכות שלך ושולף נתונים בזמן אמת
            </p>
          </motion.div>
        </motion.div>

        {/* Stats below demo */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ delay: 0.7 }}
          className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto"
        >
          {[
            { label: "זמן מענה ממוצע", value: "< 3 שנ׳", icon: Zap, color: "text-cyan-400" },
            { label: "חיבור למערכות", value: "API + MCP", icon: Plug, color: "text-green-400" },
            { label: "שליפת נתונים חיה", value: "DB", icon: Database, color: "text-violet-400" },
            { label: "הרשאות והצפנה", value: "מאובטח", icon: ShieldCheck, color: "text-yellow-400" },
          ].map((stat) => (
            <div key={stat.label} className="glass rounded-xl p-4 border border-white/5 text-center">
              <stat.icon className={`w-5 h-5 ${stat.color} mx-auto mb-2`} />
              <div className={`text-2xl font-black ${stat.color}`}>{stat.value}</div>
              <div className="text-[11px] text-slate-500 mt-1">{stat.label}</div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
