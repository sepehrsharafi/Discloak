import type { MetadataRoute } from "next";
import { cities } from "@/cities";
import { allSlugs, syncedAt } from "@/cities/project-store";
import { site } from "@/site.config";

/** One sitemap per city, because a single one may only list 50,000 pages. */
export async function generateSitemaps() {
  return cities.map(({ id }) => ({ id }));
}

/** Only pages that say something: the city, its neighborhoods and its projects. */
export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const city = await id;
  const [lastModified, slugs] = await Promise.all([syncedAt(city), allSlugs(city)]);
  const pages = slugs.map((slug) => ({ url: `${site.url}/${city}/${slug}`, lastModified }));
  return [{ url: `${site.url}/${city}`, lastModified }, ...pages];
}
