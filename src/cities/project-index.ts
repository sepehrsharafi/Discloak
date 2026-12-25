import { distanceBetween } from "@/lib/geo";
import { roughFloors } from "@/lib/size";
import { slugify } from "@/lib/text";
import type { StoredProject } from "./types";

/** What is worked out once per sync, so that a visit only has to look things up. */

export type IndexedProject = {
  key: string;
  lat: number;
  lon: number;
  finished: boolean;
  lot_id: string | null;
  slug: string | null;
  page_slug: string | null;
  is_main: boolean;
  size: number;
  area_key: string | null;
  data: StoredProject;
};

export type IndexedArea = { slug: string; key: string; parts: string[]; district: string; /** New ones, also those too little known for a page. */ buildings: number };

const STAGE_PROGRESS = ["finished", "approved_to_build", "plans_approved", "proposed", "on_hold"];

/** Pages must say something useful: a type, a stage, and floors or homes. */
const deservesPage = (project: StoredProject) =>
  project.kind === "new_building" && project.stage !== "finished" && Boolean(project.floors ?? project.homes);

const addressSlug = (project: StoredProject) => slugify(`${project.address} ${project.district}`);
/** In meters. Farther apart than this, one address means two places: "100 London Road" exists twice in Merton. */
const SAME_PLACE = 500;

/** Several neighborhoods joined into one name still count as one area. */
export const areaKey = (area: string[] | undefined) => (area ? slugify(area.join(" ")) : null);

type Page = { slug: string; main: StoredProject };

/** The pages by address. The same one is sometimes filed twice, and then the furthest along speaks for it. */
function findPages(projects: StoredProject[]) {
  const pages = new Map<string, Page[]>();
  for (const [slug, candidates] of Map.groupBy(projects.filter(deservesPage), addressSlug)) {
    const mains: StoredProject[] = [];
    for (const candidate of candidates.toSorted((a, b) => STAGE_PROGRESS.indexOf(a.stage) - STAGE_PROGRESS.indexOf(b.stage))) {
      if (mains.every((main) => distanceBetween(main, candidate) > SAME_PLACE)) mains.push(candidate);
    }
    // Numbered from south to north, because a place never changes and a stage does.
    mains.sort((a, b) => a.lat - b.lat);
    pages.set(slug, mains.map((main, index) => ({ slug: index === 0 ? slug : `${slug}-${index + 1}`, main })));
  }
  return pages;
}

function indexAreas(pages: Page[], projects: IndexedProject[]): IndexedArea[] {
  const slugs = new Set(pages.map(({ slug }) => slug));
  const byArea = Map.groupBy(pages.map(({ main }) => main).filter(({ area }) => area), ({ area }) => areaKey(area)!);
  const buildings = Map.groupBy(projects.filter(isBuildingToCome), ({ area_key }) => area_key);
  const byShortName = Map.groupBy(byArea.values(), ([main]) => slugify(main.area![0]));
  return [...byArea].map(([key, mains]) => {
    const { area: parts = [], district } = mains[0];
    const short = slugify(parts[0]);
    // Short web addresses, unless two areas would fight over one.
    const slug = byShortName.get(short)!.length === 1 && !slugs.has(short) ? short : key;
    return { slug, key, parts, district, buildings: buildings.get(key)!.length };
  });
}

/** Each new building once, with or without a page. `countBuildings` asks the database for the same. */
const isBuildingToCome = ({ data, finished, is_main, page_slug }: IndexedProject) =>
  data.kind === "new_building" && !finished && (is_main || !page_slug);

export function indexProjects(projects: StoredProject[]): { projects: IndexedProject[]; areas: IndexedArea[] } {
  const pages = findPages(projects);
  const used = new Map<string, number>();
  const indexed = projects.map((project): IndexedProject => {
    // Some cities give one number to several buildings.
    const times = (used.get(project.id) ?? 0) + 1;
    used.set(project.id, times);
    const page =
      project.kind === "new_building"
        ? pages.get(addressSlug(project))?.find(({ main }) => distanceBetween(main, project) <= SAME_PLACE)
        : undefined;
    return {
      key: times === 1 ? project.id : `${project.id}#${times}`,
      lat: project.lat,
      lon: project.lon,
      finished: project.stage === "finished",
      lot_id: project.lotId ?? null,
      slug: page && deservesPage(project) ? page.slug : null,
      page_slug: page?.slug ?? null,
      is_main: page?.main === project,
      size: roughFloors(project),
      area_key: areaKey(project.area),
      data: project,
    };
  });
  return { projects: indexed, areas: indexAreas([...pages.values()].flat(), indexed) };
}
