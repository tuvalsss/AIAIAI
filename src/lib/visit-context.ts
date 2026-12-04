/**
 * Per-visit context kept in sessionStorage (nothing leaves the browser until
 * the visitor submits the contact form). Lets each lead show where the person
 * came from, which campaign, which pages they read and how long they stayed.
 */

const KEY = "3ai_visit";

export type VisitContext = {
  landing: string;
  referrer: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  gclid?: string;
  start: number;
  pages: number;
  paths: string[];
};

function load(): VisitContext | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as VisitContext) : null;
  } catch {
    return null;
  }
}

function save(ctx: VisitContext) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ctx));
  } catch {
    // storage blocked: context is best-effort
  }
}

export function recordPageView(path: string) {
  if (typeof window === "undefined") return;
  let ctx = load();
  if (!ctx) {
    const q = new URLSearchParams(window.location.search);
    let referrer = "";
    try {
      if (document.referrer && new URL(document.referrer).host !== window.location.host) referrer = document.referrer;
    } catch {
      // ignore malformed referrer
    }
    ctx = {
      landing: path + window.location.search,
      referrer,
      utmSource: q.get("utm_source") || undefined,
      utmMedium: q.get("utm_medium") || undefined,
      utmCampaign: q.get("utm_campaign") || undefined,
      utmTerm: q.get("utm_term") || undefined,
      utmContent: q.get("utm_content") || undefined,
      gclid: q.get("gclid") || undefined,
      start: Date.now(),
      pages: 0,
      paths: [],
    };
  }
  if (ctx.paths[ctx.paths.length - 1] !== path) {
    ctx.pages += 1;
    ctx.paths = [...ctx.paths, path].slice(-15);
  }
  save(ctx);
}

export function getVisitContext() {
  if (typeof window === "undefined") return {};
  const ctx = load();
  return {
    ...(ctx || {}),
    page: window.location.pathname,
    secondsOnSite: ctx ? Math.round((Date.now() - ctx.start) / 1000) : undefined,
    lang: navigator.language,
  };
}
