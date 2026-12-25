import type { NextConfig } from "next";

/**
 * Whoever reads only the first part of a page has to find its title and share image there. The list of Next.js
 * (HTML_LIMITED_BOT_UA_RE), plus messengers and AI assistants that are missing in it.
 */
const simpleReaders = new RegExp(
  [
    "[\\w-]-Google|Google-[\\w-]|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare",
    "quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot",
    "LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight",
    "TelegramBot|Viber|Pinterest|Mastodon|Bluesky|Iframely|Embedly|MicrosoftPreview|SkypeSpaces",
    "GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|Claude-SearchBot|PerplexityBot|Perplexity-User|meta-external|Amazonbot|CCBot",
  ].join("|"),
  "i",
);

const nextConfig: NextConfig = {
  htmlLimitedBots: simpleReaders,
  // Next.js keeps this address for itself, although it serves nothing there once there are several sitemaps.
  rewrites: async () => [{ source: "/sitemap.xml", destination: "/sitemap-index.xml" }],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
