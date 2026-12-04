"use client";

import { Analytics } from "@vercel/analytics/next";

/** Vercel Analytics, with the secret part of document links (/d/<token>) removed. */
export default function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = new URL(event.url);
        if (url.pathname.startsWith("/d/")) url.pathname = "/d/[token]";
        return { ...event, url: url.toString() };
      }}
    />
  );
}
