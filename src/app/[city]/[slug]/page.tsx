import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findCity } from "@/cities";
import { biggestSlugs, findArea, findPage, syncedAt } from "@/cities/project-store";
import { AreaView, pagesAnswer } from "@/features/pages/area-view";
import { ProjectView } from "@/features/pages/project-view";
import { answerFor } from "@/lib/describe";
import { pageMetadata } from "@/lib/page-metadata";
import { areaTitle, districtName } from "@/lib/place-name";

type Props = PageProps<"/[city]/[slug]">;

/** Everything we know ourselves is in the page. Whatever a city has to be asked for loads in the browser. */
export const ensureStatic = "navigation";
/** A page that is not made yet takes milliseconds, and an address that does not exist can still answer 404. */
export const instant = false;

/** The biggest projects are built ahead. The rest are made on their first visit. */
export async function generateStaticParams() {
  return (await biggestSlugs(40)).filter(({ city }) => findCity(city));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city: cityId, slug } = await params;
  const city = findCity(cityId);
  if (!city) return {};
  const path = `/${cityId}/${slug}`;

  const page = await findPage(cityId, slug);
  if (page) {
    const { address, district } = page.main;
    const place = `${address}, ${districtName(city, district)}`;
    const title = `What's being built at ${place}?`;
    return pageMetadata({ title, description: `${place}: ${answerFor(page.main, await syncedAt(cityId))}`, path, alt: title });
  }
  const found = await findArea(cityId, slug);
  if (found) {
    const place = areaTitle(city, found.area);
    const title = `What's being built in ${place}?`;
    return pageMetadata({ title, description: `${place}: ${pagesAnswer(found.pages, found.area.buildings)}`, path, alt: title });
  }
  return {};
}

export default async function PublicPage({ params }: Props) {
  const { city: cityId, slug } = await params;
  const city = findCity(cityId);
  if (!city) notFound();

  const page = await findPage(city.id, slug);
  if (page) return <ProjectView city={city} page={page} />;

  const found = await findArea(city.id, slug);
  if (found) return <AreaView city={city} {...found} />;

  notFound();
}
