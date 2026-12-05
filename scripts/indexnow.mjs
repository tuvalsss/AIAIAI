#!/usr/bin/env node
/**
 * Tells IndexNow engines (Bing, which ChatGPT search draws on, plus Yandex, Seznam, Naver)
 * that the site's pages changed, so they recrawl now rather than in weeks.
 * Reads the live sitemap and submits every URL in it.
 *
 * Usage: node scripts/indexnow.mjs [site-url]
 * The key is public by design: engines verify it by fetching /<key>.txt from the site.
 */
const SITE = (process.argv[2] || "https://www.3ai.co.il").replace(/\/$/, "");
const KEY = "75dab42ef266e67ff7c9d5586645424f";

const sitemap = await fetch(`${SITE}/sitemap.xml`).then((r) => {
  if (!r.ok) throw new Error(`sitemap: HTTP ${r.status}`);
  return r.text();
});
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
for (const extra of ["/llms.txt", "/llms-full.txt"]) urls.push(`${SITE}${extra}`);

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls }),
});
console.log(`IndexNow: submitted ${urls.length} URLs, HTTP ${res.status} ${await res.text()}`);
// 200 = accepted, 202 = accepted and key check pending. Anything else is a real failure.
if (![200, 202].includes(res.status)) process.exit(1);
