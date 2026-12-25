import type { Metadata } from "next";
import Link from "next/link";
import { cities } from "@/cities";
import { PageSection, PageShell } from "@/features/pages/page-shell";
import { cityCrumb, listOf, pageThings, StructuredData } from "@/features/pages/structured-data";
import { world, WorldSkyline } from "@/features/pages/world";
import { pageMetadata } from "@/lib/page-metadata";
import { joinList } from "@/lib/text";

export const ensureStatic = "navigation";
export const instant = false;

const question = "What's being built in your city?";
const path = "/cities";

async function answerForAll() {
  const { buildings, byCountry } = await world();
  const countries = joinList(byCountry.map(([country, listed]) => `${country} (${listed.length})`));
  return `${buildings.toLocaleString("en-US")} new buildings are planned or under way in ${cities.length} cities: ${countries}.`;
}

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({ title: question, description: `${await answerForAll()} See which ones, how tall they get and who's behind them.`, path, alt: question });
}

export default async function CitiesPage() {
  const [{ byCountry }, answer] = await Promise.all([world(), answerForAll()]);
  return (
    <PageShell context="All cities" question={question} answer={answer} skyline={<WorldSkyline />}>
      <StructuredData
        things={pageThings({
          type: "CollectionPage",
          name: question,
          description: answer,
          crumbs: [{ name: "All cities", path }],
          image: `${path}/opengraph-image`,
          more: { mainEntity: listOf(cities.map(cityCrumb)) },
        })}
      />
      {byCountry.map(([country, listed]) => (
        <PageSection key={country} title={country}>
          <ul className="gap-x-6 sm:columns-2 lg:columns-3">
            {listed.map(({ city, buildings }) => (
              <li key={city.id} className="break-inside-avoid">
                <Link href={`/${city.id}`} className="-mx-3 flex items-baseline justify-between gap-3 rounded-xl px-3 py-1.5 transition-colors hover:bg-wash">
                  <span className="font-medium">{city.name}</span>
                  <span className="text-small text-quiet">{buildings.toLocaleString("en-US")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </PageSection>
      ))}
    </PageShell>
  );
}
