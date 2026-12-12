import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

// Private pages stay out of every index. Search and AI assistants are named so they know the public
// pages, /llms.txt and the blog are open to them.
const PRIVATE = ["/dashboard", "/onboarding", "/admin", "/api/", "/invite", "/reset-password", "/auth/"];
const AI_CRAWLERS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User",
  "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
