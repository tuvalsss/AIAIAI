"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Globe2 } from "lucide-react";

const languages = { he: "עברית", ru: "Русский", fr: "Français", es: "Español" };
type Language = keyof typeof languages;
type Dictionary = Record<string, string>;
const key = "3ai-language";
const attributes = ["placeholder", "aria-label", "title", "alt"];
const ignore = "script, style, noscript, svg, textarea, [contenteditable=true], [translate=no]";

function language(value: string | null): Language | undefined {
  return value && Object.hasOwn(languages, value) ? value as Language : undefined;
}

function selectedLanguage() {
  const requested = language(new URL(location.href).searchParams.get("lang"));
  try {
    return requested ?? language(localStorage.getItem(key)) ?? "he";
  } catch {
    return requested ?? "he";
  }
}

function localize(root: Node, dictionary: Dictionary) {
  function substitute(value: string) {
    const match = dictionary[value.trim().replace(/\s+/g, " ")];
    return typeof match === "string" ? value.replace(/\S[\s\S]*\S|\S/, () => match) : value;
  }

  function update(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const original = node.nodeValue ?? "";
      if (!/[א-ת]/.test(original)) return;
      const result = substitute(original);
      if (result !== original) node.nodeValue = result;
    } else if (node instanceof HTMLElement) {
      for (const name of attributes) {
        const original = node.getAttribute(name);
        if (!original) continue;
        const result = substitute(original);
        if (result !== original) node.setAttribute(name, result);
      }
    }
  }

  const element = root instanceof Element ? root : root.parentElement;
  if (element?.closest(ignore)) return;
  update(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => node instanceof Element && node.matches(ignore) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  while (walker.nextNode()) update(walker.currentNode);
}

function subscribe(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener("popstate", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("popstate", notify);
  };
}

export default function LanguagePicker() {
  const pathname = usePathname();
  const active = useSyncExternalStore(subscribe, selectedLanguage, (): Language => "he");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const chosen = active;
    if (new URL(location.href).searchParams.has("lang")) {
      try { localStorage.setItem(key, chosen); } catch { /* Session storage is optional. */ }
    }
    if (chosen === "he") return;
    const controller = new AbortController();
    let observer: MutationObserver | undefined;
    async function apply() {
      const response = await fetch(`/locales/${chosen}.json`, { signal: controller.signal });
      if (!response.ok) throw new Error("Dictionary unavailable");
      const dictionary: Dictionary = await response.json();
      if (controller.signal.aborted) return;
      setFailed(false);
      document.documentElement.lang = chosen;
      document.documentElement.dir = "ltr";
      localize(document.body, dictionary);
      if (document.head.querySelector("title")) document.title = dictionary[document.title] ?? document.title;
      observer = new MutationObserver((records) => {
        for (const record of records) {
          if (record.type === "childList") record.addedNodes.forEach(node => localize(node, dictionary));
          else localize(record.target, dictionary);
        }
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes });
    }
    apply().catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      observer?.disconnect();
      document.documentElement.lang = "he";
      document.documentElement.dir = "rtl";
    };
  }, [pathname, active]);

  function change(value: Language) {
    const url = new URL(location.href);
    url.searchParams.set("lang", value);
    // A full navigation also resets translated text inside interactive React controls.
    location.assign(url.toString());
  }

  return (
    <label dir="ltr" translate="no" className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-500/40 px-2 py-1 text-sm text-slate-400">
      <Globe2 className="h-4 w-4" aria-hidden="true" />
      <select aria-label="שפה / Langue / Idioma / Язык" value={active} onChange={e => change(e.target.value as Language)} className="max-w-24 cursor-pointer bg-transparent py-1">
        {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
      </select>
      {failed && <button type="button" onClick={() => location.reload()} aria-label="Retry translation">↻</button>}
    </label>
  );
}
