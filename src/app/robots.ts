import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Private areas: admin, client portal, signed document links and the API. */
const PRIVATE = ["/api/", "/admin", "/d/", "/portal"];

/**
 * Search and AI crawlers we want, named one by one. "*" already allows them, but some
 * engines only act on a rule that names them, and naming them documents the intent.
 * Includes both the crawlers that build search indexes (OAI-SearchBot, Claude-SearchBot,
 * PerplexityBot) and the ones that fetch a page when a user asks about it (ChatGPT-User,
 * Claude-User, Perplexity-User).
 */
const AI_AND_SEARCH_BOTS = [
  "Googlebot",
  "Google-Extended",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "MistralAI-User",
  "DuckAssistBot",
  "YouBot",
  "cohere-ai",
  "Amazonbot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_AND_SEARCH_BOTS, allow: "/", disallow: PRIVATE },
      { userAgent: "*", allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
