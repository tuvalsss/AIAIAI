/**
 * Generates src/app/theme-light.css: the light theme as overrides of the colour
 * utilities the (dark-first) public site uses. Run after adding new colour
 * classes to the public pages:  node scripts/gen-light-theme.mjs
 *
 * Every rule is scoped to html.light and skips anything inside .theme-lock
 * (admin, client portal, documents, chat/terminal mockups that stay dark).
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import colors from "tailwindcss/colors.js";

const ROOT = new URL("..", import.meta.url).pathname;
const SKIP = ["/admin/", "/portal/", "/billing/", "/d/[token]", "/api/"];

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(f) && !SKIP.some((s) => p.includes(s))) out.push(p);
  }
  return out;
}

const VARIANTS = "(?:(?:sm|md|lg|xl|hover|focus|group-hover|placeholder):)*";
const TOKEN = new RegExp(
  `(?<![\\w-])(${VARIANTS})(text|bg|border|from|via|to|divide|placeholder)-((?:\\[#[0-9a-fA-F]{3,8}\\]|white|black|slate-\\d+|[a-z]+-\\d{2,3}))(\\/(?:\\d+|\\[[\\d.]+\\]))?(?![\\w-])`,
  "g",
);

const tokens = new Set();
for (const file of walk(join(ROOT, "src"))) {
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(TOKEN)) tokens.add(m[0]);
}

const esc = (s) => s.replace(/[^a-zA-Z0-9_-]/g, (c) => "\\" + c);
const hexRgb = (h) => {
  h = h.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ");
};
const alphaOf = (a) => (a ? (a.startsWith("/[") ? Number(a.slice(2, -1)) : Number(a.slice(1)) / 100) : 1);
const rgba = (hex, a) => `rgb(${hexRgb(hex)} / ${+a.toFixed(3)})`;

// Dark page colours -> light page colours.
const SURFACE = {
  "#030712": "#f8fafc", // page
  "#0a0f1e": "#ffffff",
  "#0b1120": "#ffffff",
  "#080d1a": "#f1f5f9",
  "#070c1a": "#f1f5f9",
  "#0d1b3e": "#e0f2fe",
  "#1e1040": "#ede9fe",
};
const INK = "#0f172a"; // slate-900
const HUES = ["red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky", "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose"];
const PALE_HUES = ["amber", "yellow", "lime"]; // need a darker shade to read on white

function decl(kind, color, alpha) {
  const a = alpha;
  if (kind === "text") {
    if (color === "white") return `color:${a < 1 ? rgba(INK, Math.max(a, 0.55)) : INK}`;
    const sl = color.match(/^slate-(\d+)$/);
    if (sl) {
      const n = +sl[1];
      // Google-style text ladder on white: primary ~#1e293b, secondary #475569,
      // tertiary still >= 4.5:1 even on tinted cards.
      const map = { 50: "#1e293b", 100: "#1e293b", 200: "#1e293b", 300: "#334155", 400: "#475569", 500: "#526075", 600: "#5b687c" };
      return map[n] ? `color:${map[n]}` : null;
    }
    const hu = color.match(/^([a-z]+)-(\d+)$/);
    if (hu && HUES.includes(hu[1]) && +hu[2] <= 500) {
      // Neon accents read on black; on white they need the deep end of the same hue.
      const shade = { 50: 800, 100: 800, 200: 800, 300: 800, 400: PALE_HUES.includes(hu[1]) ? 800 : 700, 500: PALE_HUES.includes(hu[1]) ? 800 : 700 }[+hu[2]];
      return `color:${a < 1 ? rgba(colors[hu[1]][shade], a) : colors[hu[1]][shade]}`;
    }
    return null;
  }
  if (kind === "bg") {
    if (color === "white") return a < 1 ? `background-color:${rgba(INK, Math.min(a * 0.6, 0.08))}` : null;
    const hex = color.match(/^\[(#[0-9a-fA-F]+)\]$/)?.[1]?.toLowerCase();
    if (hex && SURFACE[hex]) return `background-color:${rgba(SURFACE[hex], a)}`;
    const hu = color.match(/^([a-z]+)-(\d+)$/);
    if (hu && HUES.includes(hu[1]) && +hu[2] >= 800 && a < 1) return `background-color:${rgba(colors[hu[1]][300], Math.min(a * 2, 0.35))}`;
    return null;
  }
  if (kind === "border" || kind === "divide") {
    const prop = kind === "border" ? "border-color" : "border-color";
    if (color === "white" && a < 1) return `${prop}:${rgba(INK, Math.min(Math.max(a * 0.9, 0.08), 0.2))}`;
    return null;
  }
  if (kind === "from" || kind === "via" || kind === "to") {
    const hex = color.match(/^\[(#[0-9a-fA-F]+)\]$/)?.[1]?.toLowerCase();
    // Deep tints (from-cyan-900/20) are dark washes on the dark page; on light, pale washes.
    const deep = color.match(/^([a-z]+)-(\d+)$/);
    let base = hex && SURFACE[hex];
    let al = a;
    if (!base && deep && HUES.includes(deep[1]) && +deep[2] >= 800 && a < 1) {
      base = colors[deep[1]][200];
      al = Math.min(a * 2.5, 0.6);
    }
    if (!base) return null;
    const c = rgba(base, al);
    const c0 = rgba(base, 0);
    if (kind === "from") return `--tw-gradient-from:${c} var(--tw-gradient-from-position);--tw-gradient-to:${c0} var(--tw-gradient-to-position);--tw-gradient-stops:var(--tw-gradient-from),var(--tw-gradient-to)`;
    if (kind === "via") return `--tw-gradient-to:${c0} var(--tw-gradient-to-position);--tw-gradient-stops:var(--tw-gradient-from),${c} var(--tw-gradient-via-position),var(--tw-gradient-to)`;
    return `--tw-gradient-to:${c} var(--tw-gradient-to-position)`;
  }
  return null;
}

const MEDIA = { sm: 640, md: 768, lg: 1024, xl: 1280 };
const NOT = ":not(.theme-lock,.theme-lock *)";
const rules = [];
for (const t of [...tokens].sort()) {
  const m = t.match(new RegExp(`^(${VARIANTS})(text|bg|border|from|via|to|divide|placeholder)-(.+?)(\\/(?:\\d+|\\[[\\d.]+\\]))?$`));
  if (!m) continue;
  const [, vars, kind, color, alpha] = m;
  if (kind === "placeholder") continue;
  const body = decl(kind, color, alphaOf(alpha));
  if (!body) continue;
  const v = vars ? vars.split(":").filter(Boolean) : [];
  let sel = "." + esc(t);
  let pre = "html.light ";
  let media = null;
  let pseudo = "";
  for (const x of v) {
    if (x === "placeholder") pseudo = "::placeholder";
    if (x === "hover") sel += ":hover";
    else if (x === "focus") sel += ":focus";
    else if (x === "group-hover") pre += ".group:hover ";
    else if (MEDIA[x]) media = MEDIA[x];
  }
  const target = kind === "divide" ? `${pre}${sel}${NOT}>:not([hidden])~:not([hidden])` : `${pre}${sel}${NOT}${pseudo}`;
  const rule = `${target}{${body}}`;
  rules.push(media ? `@media (min-width:${media}px){${rule}}` : rule);
}

// Text that sits on a solid colour (gradient buttons, icon tiles, badges) stays white:
// the background keeps its colour in both themes. [class~=x] matches the exact class
// only, so faint tints such as from-cyan-500/15 are not caught.
const solid = new Set([".btn-primary"]);
for (const t of tokens) {
  const m = t.match(/^(?:hover:|group-hover:)?(bg|from|via|to)-([a-z]+)-(\d+)$/);
  if (m && HUES.includes(m[2]) && +m[3] >= 400 && +m[3] <= 700) solid.add(`[class~="${t.replace(/^(?:hover:|group-hover:)/, "")}"]`);
}
const sol = [...solid].sort().join(",");
const whites = [...tokens].filter((t) => /^text-white(\/\d+)?$/.test(t)).sort();
for (const t of whites) {
  const a = alphaOf(t.slice(10));
  const c = a < 1 ? `rgb(255 255 255 / ${a})` : "#fff";
  const cls = "." + esc(t);
  rules.push(`html.light :is(${sol})${cls},html.light :is(${sol}) ${cls}{color:${c}}`);
}

// ...unless it sits on a surface panel inside that colour (e.g. an icon tile of a page
// colour on a gradient header): the panel turns light, so its text turns dark again.
const surf = [...tokens].filter((t) => /^bg-\[#[0-9a-fA-F]+\](\/\d+)?$/.test(t) && SURFACE[t.match(/#[0-9a-fA-F]+/)[0].toLowerCase()]);
if (surf.length) {
  const sf = surf.map((t) => `[class~="${t}"]`).join(",");
  for (const t of whites) {
    const cls = "." + esc(t);
    rules.push(`html.light :is(${sol}) :is(${sf})${cls}:not(.theme-lock *),html.light :is(${sol}) :is(${sf}) ${cls}:not(.theme-lock *){color:${INK}}`);
  }
}

const out = `/* Generated by scripts/gen-light-theme.mjs — do not edit by hand. */\n${rules.join("\n")}\n`;
writeFileSync(join(ROOT, "src/app/theme-light.css"), out);
console.log(`${rules.length} rules from ${tokens.size} colour classes`);
