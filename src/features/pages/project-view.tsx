import Link from "next/link";
import type { ReactNode } from "react";
import { areaOf, type findPage, nearestPages, syncedAt } from "@/cities/project-store";
import type { City } from "@/cities/types";
import { DataNote } from "@/components/data-note";
import { Facts } from "@/components/facts";
import { KindGlyph } from "@/components/kind-glyph";
import { viewHref } from "@/features/explore/view-state";
import { answerFor, approvalLabel, finishRange, kindLabels, monthAndYear, stageLabel } from "@/lib/describe";
import { areaTitle, districtName } from "@/lib/place-name";
import { Background } from "./background";
import { PageSection, PageShell } from "./page-shell";
import { ProjectLinks } from "./project-links";
import { SitePhoto } from "./site-photo";
import { SitePhotos } from "./site-photos";
import { Skyline, type Tower } from "./skyline";
import { areaCrumb, cityCrumb, pageCrumb, pageThings, sitePlace, StructuredData } from "./structured-data";
import { neighborsOf } from "./towers";

const NEIGHBORS_IN_SKYLINE = 5;
const NEIGHBORS_IN_LIST = 6;

type Props = { city: City; page: NonNullable<Awaited<ReturnType<typeof findPage>>> };

export async function ProjectView({ city, page }: Props) {
  const { main, related } = page;
  const [updated, area, nearest, { unit, neighbors }] = await Promise.all([
    syncedAt(city.id),
    areaOf(city.id, main.area),
    nearestPages(city.id, page.slug, { lat: main.lat, lon: main.lon }, NEIGHBORS_IN_LIST),
    neighborsOf(city.id, page, NEIGHBORS_IN_SKYLINE),
  ]);
  const finish = finishRange(main, updated);

  const towers: Tower[] = [
    { key: page.slug, size: main[unit]!, label: main.address },
    ...neighbors.map(({ page: other, distance }) => ({
      key: other.slug,
      size: other.main[unit]!,
      label: other.main.address,
      detail: `${distance} m away`,
      href: `/${city.id}/${other.slug}`,
    })),
  ];

  const facts: [string, ReactNode][] = [
    ["Type", kindLabels[main.kind]],
    ["Floors", main.floors],
    ["Homes", main.homes?.toLocaleString("en-US")],
    ["Stage", stageLabel(main)],
    ["Filed", main.filedOn && monthAndYear(main.filedOn)],
    [approvalLabel(city.id), main.permittedOn && monthAndYear(main.permittedOn)],
    ["Usual finish", finish && `${finish.from} to ${finish.to}`],
  ];

  const question = `What's being built at ${main.address}?`;
  const answer = answerFor(main, updated);

  return (
    <PageShell
      city={city}
      context={
        area ? (
          <Link href={`/${city.id}/${area.slug}`} className="underline decoration-white/50 underline-offset-4">
            {areaTitle(city, area)}
          </Link>
        ) : (
          districtName(city, main.district)
        )
      }
      question={question}
      answer={answer}
      action={{
        label: "See it on the map",
        href: viewHref({ city, place: { ...main, label: main.address }, project: main.id }),
      }}
      skyline={<Skyline towers={towers} unit={unit} />}
    >
      <StructuredData
        things={pageThings({
          name: question,
          description: answer,
          crumbs: [cityCrumb(city), ...(area ? [areaCrumb(city, area)] : []), pageCrumb(page)],
          modified: updated,
          image: `/${city.id}/${page.slug}/opengraph-image`,
          more: { about: sitePlace(city, main), isBasedOn: main.sourceUrl },
        })}
      />
      <PageSection title="The plan">
        <Facts items={facts} />
        {related.length > 0 && (
          <>
            <h3 className="mt-6 mb-1.5 font-semibold">Also filed for this lot</h3>
            <ul className="space-y-1.5">
              {related.map((project) => (
                <li key={project.id} className="flex flex-wrap items-center gap-x-2">
                  <KindGlyph kind={project.kind} />
                  {kindLabels[project.kind]}, {project.address}
                  <span className="text-quiet">{stageLabel(project)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </PageSection>

      <SitePhoto city={city.id} address={main.address} lat={main.lat} lon={main.lon} />

      {(city.supports.owners || city.supports.lobbying) && (
        <Background cityId={city.id} supports={city.supports} address={main.address} lotId={main.lotId} />
      )}

      {city.photoYears.length > 0 && (
        <PageSection title="This spot from the air">
          <SitePhotos
            lat={main.lat}
            lon={main.lon}
            address={main.address}
            years={city.photoYears}
            credit={city.photoCredit}
          />
        </PageSection>
      )}

      <PageSection title="Also going up nearby">
        <ProjectLinks items={nearest} />
      </PageSection>

      <DataNote city={city} syncedAt={updated} record={main.sourceUrl} />
    </PageShell>
  );
}
