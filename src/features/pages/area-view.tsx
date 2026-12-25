import Link from "next/link";
import { type Area, type ProjectPage, syncedAt } from "@/cities/project-store";
import type { City } from "@/cities/types";
import { DataNote } from "@/components/data-note";
import { homesText } from "@/lib/describe";
import { biggestOf } from "@/lib/size";
import { areaTitle } from "@/lib/place-name";
import { joinList, plural } from "@/lib/text";
import { PageSection, PageShell } from "./page-shell";
import { ProjectLinks } from "./project-links";
import { areaCrumb, cityCrumb, listOf, pageCrumb, pageThings, StructuredData } from "./structured-data";
import { Skyline } from "./skyline";
import { biggestPages } from "./towers";

const TOWERS = 8;

/** How much is being built, and what stands out. Only the buildings of known size have a page. */
export function pagesAnswer(pages: ProjectPage[], buildings: number) {
  const isWhole = pages.length >= buildings;
  const homes = pages.reduce((sum, page) => sum + (page.main.homes ?? 0), 0);
  const verb = buildings === 1 ? "is" : "are";
  const biggest = pages.length > 1 ? biggestOf(pages.map((page) => page.main)) : null;
  const known = isWhole ? "" : " known one";
  return [
    `${plural(buildings, "new building")}${homes && isWhole ? ` with ${homesText(homes)}` : ""} ${verb} planned or under way.`,
    biggest?.unit === "floors" && `The tallest${known} is ${plural(biggest.item.floors!, "floor")}, at ${biggest.item.address}.`,
    biggest?.unit === "homes" && `The biggest${known} has ${homesText(biggest.item.homes!)}, at ${biggest.item.address}.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** The biggest buildings of an area or a whole city, side by side. */
export const biggestTowers = (pages: ProjectPage[]) => biggestPages(pages, TOWERS);

export function BiggestSkyline({ city, unit, pages }: { city: City } & ReturnType<typeof biggestTowers>) {
  const towers = pages.map(({ slug, main }) => ({
    key: slug,
    size: main[unit]!,
    label: main.address,
    href: `/${city.id}/${slug}`,
  }));
  return <Skyline subject={false} unit={unit} towers={towers} />;
}

export async function AreaView({ city, area, pages }: { city: City; area: Area; pages: ProjectPage[] }) {
  const { district, parts } = area;
  const updated = await syncedAt(city.id);
  const question = `What's being built in ${joinList(parts)}?`;
  const answer = pagesAnswer(pages, area.buildings);
  return (
    <PageShell
      city={city}
      context={
        <>
          {/* Some districts are one big neighborhood, or the whole city. */}
          {![city.name, ...parts].includes(district) && `${district}, `}
          <Link href={`/${city.id}`} className="underline decoration-white/50 underline-offset-4">
            {city.name}
          </Link>
        </>
      }
      question={question}
      answer={answer}
      skyline={<BiggestSkyline city={city} {...biggestTowers(pages)} />}
    >
      <StructuredData
        things={pageThings({
          type: "CollectionPage",
          name: question,
          description: answer,
          crumbs: [cityCrumb(city), areaCrumb(city, area)],
          modified: updated,
          image: `/${city.id}/${area.slug}/opengraph-image`,
          more: {
            about: { "@type": "Place", name: areaTitle(city, area), containedInPlace: { "@type": "City", name: city.name } },
            mainEntity: listOf(pages.map(pageCrumb)),
          },
        })}
      />
      <PageSection title={pages.length < area.buildings ? `${pages.length.toLocaleString("en-US")} of known size` : plural(pages.length, "new building")}>
        <ProjectLinks items={pages.map((page) => ({ page }))} />
      </PageSection>
      <DataNote city={city} syncedAt={updated} />
    </PageShell>
  );
}
