import type { MetadataRoute } from "next";
import { cities } from "@/cities";
import { site } from "@/site.config";

export default function robots(): MetadataRoute.Robots {
  return {
    // The map stays open to crawlers, so they can read that it asks not to be indexed.
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: cities.map(({ id }) => `${site.url}/sitemap/${id}.xml`),
  };
}
