import { cities } from "@/cities";
import { syncTimes } from "@/cities/project-store";
import { site } from "@/site.config";
import { GENERAL } from "../sitemap";

/** The one address to give to a search engine. It leads to the sitemap of every city. */
export async function GET() {
  const times = await syncTimes();
  // A new city has no pages before its first sync, and must not keep the others from being found.
  const dated = cities.flatMap(({ id }) => (times[id] ? [{ id, at: times[id] }] : []));
  const entries = [{ id: GENERAL, at: undefined }, ...dated].map(
    ({ id, at }) => `<sitemap><loc>${site.url}/sitemap/${id}.xml</loc>${at ? `<lastmod>${at}</lastmod>` : ""}</sitemap>`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</sitemapindex>\n`,
    { headers: { "content-type": "application/xml" } },
  );
}
