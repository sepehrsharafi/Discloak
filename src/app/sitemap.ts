import type { MetadataRoute } from "next";
import { cities } from "@/cities";
import { allSlugs, syncedAt } from "@/cities/project-store";
import { site } from "@/site.config";

/** The pages that belong to no city. */
export const GENERAL = "general";

/** One sitemap per city, because a single one may only list 50,000 pages. `sitemap.xml` leads to them all. */
export async function generateSitemaps() {
  return [{ id: GENERAL }, ...cities.map(({ id }) => ({ id }))];
}

/** Only pages that say something: the city, its neighborhoods and its projects. */
export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const city = await id;
  if (city === GENERAL) return ["/", "/cities", "/about", "/privacy", "/legal"].map((path) => ({ url: `${site.url}${path}` }));

  const [lastModified, { areas, projects }] = await Promise.all([syncedAt(city), allSlugs(city)]);
  const urlOf = (slug: string) => `${site.url}/${city}/${slug}`;
  return [
    { url: `${site.url}/${city}`, lastModified },
    ...areas.map((slug) => ({ url: urlOf(slug), lastModified })),
    // Search engines stop believing dates that change without the page. So without a real one there is none.
    ...projects.map(({ slug, changedAt }) => ({ url: urlOf(slug), lastModified: changedAt })),
  ];
}
