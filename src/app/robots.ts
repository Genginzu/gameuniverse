import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { getSiteUrl } from "@/lib/utils/siteUrl";

const PRIVATE_SECTIONS = ["admin", "auth", "settings", "notifications"];

/**
 * Crawlers that only collect AI training data. They bring no visitors and
 * drained the Vercel Hobby quotas (image transformations, ISR writes).
 * AI search and link-preview agents (OAI-SearchBot, PerplexityBot,
 * meta-webindexer, facebookexternalhit) stay allowed.
 */
const AI_TRAINING_CRAWLERS = [
  "meta-externalagent",
  "GPTBot",
  "ClaudeBot",
  "CCBot",
  "Bytespider",
  "Google-Extended",
  "Applebot-Extended",
];

export default function robots(): MetadataRoute.Robots {
  const localizedDisallow = routing.locales.flatMap((locale) =>
    PRIVATE_SECTIONS.map((section) => `/${locale}/${section}`)
  );

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", ...localizedDisallow],
      },
      {
        userAgent: AI_TRAINING_CRAWLERS,
        disallow: "/",
      },
    ],
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
