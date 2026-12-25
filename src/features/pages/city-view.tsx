import { cacheLife } from "next/cache";
import Link from "next/link";
import { type Area, allAreas, allPages, countBuildings, syncedAt } from "@/cities/project-store";
import type { City } from "@/cities/types";
import { DataNote } from "@/components/data-note";
import { viewHref } from "@/features/explore/view-state";
import { joinList } from "@/lib/text";
import { BiggestSkyline, biggestTowers, pagesAnswer } from "./area-view";
import { PageSection, PageShell } from "./page-shell";

/** Keeps the little that a page shows of the thousands of buildings in a city. */
export async function cityOverview(city: string) {
  "use cache";
  cacheLife("days");
  const [pages, areas, buildings] = await Promise.all([allPages(city), allAreas(city), countBuildings(city)]);
  return { answer: pagesAnswer(pages, buildings), biggest: biggestTowers(pages), areas };
}

/** By district, or in one list where most districts are a single neighborhood. */
function groupAreas(areas: Area[]): [string, Area[]][] {
  const sorted = areas.toSorted((a, b) => a.parts[0].localeCompare(b.parts[0]));
  const byDistrict = Map.groupBy(sorted, (area) => area.district);
  if (byDistrict.size === 1 || byDistrict.size > areas.length / 2) return [["Neighborhoods", sorted]];
  // "2e" comes before "10e".
  const { compare } = new Intl.Collator("en", { numeric: true });
  return [...byDistrict].sort(([a], [b]) => compare(a, b));
}

/** Every neighborhood where something is going up. */
export async function CityView({ city }: { city: City }) {
  const { answer, biggest, areas: allOfThem } = await cityOverview(city.id);
  return (
    <PageShell
      context={city.country}
      question={`What's being built in ${city.name}?`}
      answer={answer}
      action={{ label: "Open the map", href: viewHref({ city, place: city.examples[0] ?? { ...city.center, label: "", district: "" } }) }}
      skyline={<BiggestSkyline city={city} {...biggest} />}
    >
      {groupAreas(allOfThem).map(([title, areas]) => (
        <PageSection key={title} title={title}>
          <ul className="gap-x-6 sm:columns-2 lg:columns-3">
            {areas.map(({ slug, parts, buildings }) => (
              <li key={slug} className="break-inside-avoid">
                <Link
                  href={`/${city.id}/${slug}`}
                  className="-mx-3 flex items-baseline justify-between gap-3 rounded-xl px-3 py-1.5 transition-colors hover:bg-wash"
                >
                  <span className="font-medium">{joinList(parts)}</span>
                  <span className="text-small text-quiet">{buildings.toLocaleString("en-US")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </PageSection>
      ))}
      <DataNote city={city} syncedAt={await syncedAt(city.id)} />
    </PageShell>
  );
}
