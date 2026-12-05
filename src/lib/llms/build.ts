import { posts } from "@/lib/blog-posts";
import { faqs } from "@/lib/faq-data";
import { industries } from "@/lib/industries-data";
import { pricingBySlug, startingPrice } from "@/lib/pricing-data";
import { services } from "@/lib/services-data";
import { ENTITY_SUMMARY, ENTITY_SUMMARY_EN, PHONE_DISPLAY, SITE_URL, SOCIAL_PROFILES, WHATSAPP_URL } from "@/lib/site";

/**
 * llms.txt (https://llmstxt.org): a plain Markdown map of the site for AI assistants and
 * answer engines. Built from the same data as the pages, so it never drifts from them.
 */

const nis = (n: number) => `₪${new Intl.NumberFormat("he-IL").format(n)}`;

function priceLine(slug: string): string {
  const p = pricingBySlug[slug];
  if (!p) return "";
  const s = startingPrice(p);
  return ` (החל מ-${nis(s.amount)}${s.monthly ? " לחודש" : ""}, לפני מע״מ)`;
}

function header(): string {
  return `# 3AI (AIAIAI)

> ${ENTITY_SUMMARY}

${ENTITY_SUMMARY_EN}

## Key facts

- Name: 3AI (also written AIAIAI, Hebrew: אייאייאיי)
- Website: ${SITE_URL}
- Location: Tel Aviv, Israel. Serves businesses across Israel.
- Language: Hebrew first, English available
- What it builds: AI agents connected to business systems (WhatsApp bots, AI voice agents, API and MCP integrations, AI over databases, automations, AI dashboards, websites and apps)
- AI models used: Claude (Anthropic), OpenAI, Gemini, chosen per project
- Security: per-action permissions, encryption, full audit log, Israeli Privacy Protection Law compliance
- Time to first solution: days, not months
- Pricing: published at ${SITE_URL}/pricing (prices before VAT)
- Contact: phone ${PHONE_DISPLAY}, WhatsApp ${WHATSAPP_URL}, form at ${SITE_URL}/#contact
- Free 20-minute scoping call; a written quote within 24 hours
- Profiles: LinkedIn ${SOCIAL_PROFILES.linkedin}, Facebook ${SOCIAL_PROFILES.facebook}
`;
}

export function buildLlmsTxt(): string {
  const lines = [header()];

  lines.push("## Services\n");
  for (const s of services) lines.push(`- [${s.name}](${SITE_URL}/services/${s.slug}): ${s.metaDescription}${priceLine(s.slug)}`);

  lines.push("\n## Solutions by industry\n");
  for (const i of industries) lines.push(`- [${i.name}](${SITE_URL}/industries/${i.slug}): ${i.metaDescription}`);

  lines.push("\n## Guides and articles\n");
  lines.push(`- [מדריך AI לעסקים בישראל](${SITE_URL}/guide): המדריך המעשי להכנסת AI לעסק, מבוט וואטסאפ ועד MCP ואבטחה`);
  for (const p of posts) lines.push(`- [${p.title}](${SITE_URL}/blog/${p.slug}): ${p.excerpt}`);

  lines.push("\n## Company\n");
  lines.push(`- [אודות 3AI](${SITE_URL}/about): מי אנחנו, מה אנחנו בונים, עם מי אנחנו עובדים ואיך`);
  lines.push(`- [מחירון](${SITE_URL}/pricing): מחירים לכל שירות, לפני מע״מ`);
  lines.push(`- [שאלות נפוצות](${SITE_URL}/faq): עלויות, זמני הקמה, אבטחה, MCP ועוד`);
  lines.push(`- [מחשבון חיסכון](${SITE_URL}/calculator): כמה שעות וכסף אוטומציה חוסכת`);

  lines.push("\n## Optional\n");
  lines.push(`- [Full text for AI assistants](${SITE_URL}/llms-full.txt): every service, industry page, FAQ and article in one file`);
  lines.push(`- [Privacy policy](${SITE_URL}/privacy)`);
  lines.push(`- [Accessibility statement](${SITE_URL}/accessibility)`);
  return lines.join("\n") + "\n";
}

/** Strips the light Markdown used in blog bodies down to what reads well as plain text. */
const plain = (md: string) => md.replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, (_, t, href) => `${t} (${SITE_URL}${href})`);

export function buildLlmsFullTxt(): string {
  const out = [header()];

  out.push("## Services (full)\n");
  for (const s of services) {
    out.push(`### ${s.h1}\n\nURL: ${SITE_URL}/services/${s.slug}${priceLine(s.slug) ? `\nPrice:${priceLine(s.slug)}` : ""}\n\n${s.intro}\n`);
    out.push("What it includes:");
    for (const f of s.features) out.push(`- ${f.title}: ${f.body}`);
    out.push("\nExamples:");
    for (const e of s.examples) out.push(`- ${e}`);
    out.push(`\nTimeline: ${s.timeline}\n`);
    for (const f of s.faqs) out.push(`Q: ${f.q}\nA: ${f.a}\n`);
  }

  out.push("## Industries (full)\n");
  for (const i of industries) {
    out.push(`### ${i.h1}\n\nURL: ${SITE_URL}/industries/${i.slug}\n\n${i.intro}\n`);
    for (const s of i.solutions) out.push(`- ${s.title}: ${s.body}`);
    out.push("");
    for (const f of i.faqs) out.push(`Q: ${f.q}\nA: ${f.a}\n`);
  }

  out.push("## Frequently asked questions\n");
  for (const f of faqs) out.push(`Q: ${f.q}\nA: ${f.a}\n`);

  out.push("## Articles (full)\n");
  for (const p of posts) out.push(`### ${p.title}\n\nURL: ${SITE_URL}/blog/${p.slug}\nPublished: ${p.isoDate}\n\n${plain(p.content)}\n`);

  return out.join("\n") + "\n";
}
