import type { MetadataRoute } from "next";
import { site } from "@/site.config";

export default function robots(): MetadataRoute.Robots {
  return {
    // Everyone is welcome, also the crawlers of AI assistants. The map stays open to them too, so they can
    // read that it asks not to be indexed, and so that a shared link to it shows a preview.
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
