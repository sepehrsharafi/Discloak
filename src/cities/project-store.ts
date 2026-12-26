import { cacheLife } from "next/cache";
import { query } from "@/db";
import { boundsOf } from "@/lib/area";
import { boundsAround, distanceBetween } from "@/lib/geo";
import { areaKey } from "./project-index";
import { getCitySource } from "./server";
import type { LatLon, ListedProject, NearbyProject, Place, Project, StoredProject } from "./types";

/** One public page: a new building. */
export type ProjectPage = { slug: string; main: Project };

export type Area = { slug: string; parts: string[]; district: string; /** How many new ones, also those without a page. */ buildings: number };

type Row = { data: StoredProject };
type ListedRow = Row & { page_slug: string | null };
type PageRow = Row & { slug: string };

/** Turns what is stored back into what the site shows, with the city and the link to its record. */
async function readerOf(city: string) {
  const source = await getCitySource(city);
  if (!source) throw new Error(`Unknown city: ${city}`);
  const toProject = (stored: StoredProject): Project => ({ ...stored, city, sourceUrl: source.projectSourceUrl(stored) });
  const toListed = ({ data, page_slug }: ListedRow): ListedProject => ({ ...toProject(data), pageSlug: page_slug ?? undefined });
  const toPage = ({ slug, data }: PageRow): ProjectPage => ({ slug, main: toProject(data) });
  return { toProject, toListed, toPage };
}

/** Everything still in motion within a circle, nearest first. Always asked anew. */
export async function nearbyProjects(city: string, center: LatLon, radius: number): Promise<NearbyProject[]> {
  const { south, north, west, east } = boundsAround(center, radius);
  const { toListed } = await readerOf(city);
  const rows = await query<ListedRow>(
    `select data, page_slug from projects
     where city = $1 and not finished and lat between $2 and $3 and lon between $4 and $5`,
    [city, south, north, west, east],
  );
  return rows
    .map((row): NearbyProject => ({ ...toListed(row), distance: Math.round(distanceBetween(center, row.data)) }))
    .filter((project) => project.distance <= radius)
    .sort((a, b) => a.distance - b.distance);
}

/** The addresses of all projects with this house number, for the search. The first number of a row like "200-202" counts too. */
export async function projectPlaces(city: string, houseNumber: string): Promise<Place[]> {
  const rows = await query<Pick<StoredProject, "address" | "district" | "lat" | "lon"> & { lot_id: string | null }>(
    `select data->>'address' as address, data->>'district' as district, lat, lon, lot_id from projects
     where city = $1 and not finished and split_part(data->>'address', ' ', 1) ~* $2`,
    [city, `^${houseNumber.replace(/[^\dA-Z-]/gi, "")}(-\\d+[a-z]?)?,?$`],
  );
  return rows.map(({ address, lot_id, ...spot }) => ({ label: address, ...spot, ...(lot_id && { lotId: lot_id }) }));
}

/** More than this is too much to read, and too many marks for a map. */
const MOST_IN_AREA = 500;

/** Everything still in motion inside a drawn shape, the biggest first. Only the number of them when there are too many. */
export async function projectsInArea(city: string, corners: LatLon[]): Promise<{ total: number; projects: ListedProject[] }> {
  const { south, north, west, east } = boundsOf(corners);
  const { toListed } = await readerOf(city);
  const rows = await query<ListedRow & { total: number }>(
    `select data, page_slug, count(*) over ()::int as total from projects
     where city = $1 and not finished and lat between $2 and $3 and lon between $4 and $5
       and $6::polygon @> point(lon, lat)
     order by size desc, key limit $7`,
    [city, south, north, west, east, `(${corners.map(({ lat, lon }) => `(${lon},${lat})`).join(",")})`, MOST_IN_AREA],
  );
  const total = rows[0]?.total ?? 0;
  if (total > MOST_IN_AREA) return { total, projects: [] };
  return { total, projects: rows.map(toListed) };
}

export async function latestSync(city: string) {
  const [row] = await query<{ at: Date }>("select at from synced where city = $1", [city]);
  if (!row) throw new Error(`${city} is not in the database yet. Run: npm run sync ${city}`);
  return new Date(row.at).toISOString();
}

// The rest is for public pages. Those are made ahead and may be a day old.

export async function syncedAt(city: string) {
  "use cache";
  cacheLife("days");
  return latestSync(city);
}

/** When each city was last collected. One that never was is missing. */
export async function syncTimes(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("days");
  const rows = await query<{ city: string; at: Date }>("select city, at from synced");
  return Object.fromEntries(rows.map(({ city, at }) => [city, new Date(at).toISOString()]));
}

/** A page, plus anything else filed for the same address or lot. */
export async function findPage(city: string, slug: string): Promise<(ProjectPage & { related: Project[] }) | null> {
  "use cache";
  cacheLife("days");
  const rows = await query<PageRow & { is_main: boolean }>(
    `with main as (select key, lot_id from projects where city = $1 and slug = $2 and is_main)
     select p.slug, p.data, p.key = main.key as is_main from projects p, main
     where p.city = $1 and (p.slug = $2 or p.lot_id = main.lot_id)
     order by p.slug is distinct from $2, p.key`,
    [city, slug],
  );
  const main = rows.find((row) => row.is_main);
  if (!main) return null;
  const { toPage, toProject } = await readerOf(city);
  return { ...toPage(main), related: rows.filter((row) => row !== main).map(({ data }) => toProject(data)) };
}

/** Every page of a city, the biggest building first. A lot of data, so what is made of it should be cached and not this. */
export async function allPages(city: string) {
  const { toPage } = await readerOf(city);
  return (await query<PageRow>("select slug, data from projects where city = $1 and is_main order by size desc, key", [city])).map(toPage);
}

export const allAreas = (city: string) =>
  query<Area>("select slug, parts, district, pages as buildings from areas where city = $1 order by slug", [city]);

/** How many new buildings are on their way. Many have no page, because nobody recorded their size. */
export async function countBuildings(city: string) {
  const [{ count }] = await query<{ count: number }>(
    `select count(*)::int as count from projects
     where city = $1 and not finished and data->>'kind' = 'new_building' and (is_main or page_slug is null)`,
    [city],
  );
  return count;
}

/** The web addresses of every page of a city, and when each project last changed. */
export async function allSlugs(city: string) {
  "use cache";
  cacheLife("days");
  const [areas, projects] = await Promise.all([
    query<{ slug: string }>("select slug from areas where city = $1 order by slug", [city]),
    // Read by name, because a database has this column only after its next sync.
    query<{ slug: string; changed_at: string | null }>(
      "select slug, to_jsonb(p) ->> 'changed_at' as changed_at from projects p where city = $1 and is_main order by size desc, key",
      [city],
    ),
  ]);
  return {
    areas: areas.map(({ slug }) => slug),
    projects: projects.map(({ slug, changed_at }) => ({ slug, changedAt: changed_at ?? undefined })),
  };
}

/** How many new buildings are on their way in each city. The same count as `countBuildings`. */
export async function buildingsByCity(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("days");
  const rows = await query<{ city: string; count: number }>(
    `select city, count(*)::int as count from projects
     where not finished and data->>'kind' = 'new_building' and (is_main or page_slug is null) group by city`,
  );
  return Object.fromEntries(rows.map(({ city, count }) => [city, count]));
}

/** The tallest building of each city, the tallest of all first. */
export async function tallestByCity(count: number): Promise<ProjectPage[]> {
  "use cache";
  cacheLife("days");
  const rows = await query<PageRow & { city: string }>(
    `select city, slug, data from (
       select distinct on (city) city, slug, data, (data->>'floors')::numeric as floors from projects
       where is_main and data ? 'floors' order by city, floors desc, key
     ) tallest order by floors desc limit $1`,
    [count],
  );
  return Promise.all(rows.map(async (row) => (await readerOf(row.city)).toPage(row)));
}

/** One project by its id, for a link to the map that has it open. */
export async function findProject(city: string, id: string): Promise<ListedProject | null> {
  "use cache";
  cacheLife("days");
  const [found] = await query<ListedRow>("select data, page_slug from projects where city = $1 and key = $2", [city, id]);
  return found ? (await readerOf(city)).toListed(found) : null;
}

/** The biggest buildings of each city. */
export const biggestSlugs = (perCity: number) =>
  query<{ city: string; slug: string }>(
    `select city, slug from (
       select city, slug, row_number() over (partition by city order by size desc, key) as place from projects where is_main
     ) ranked where place <= $1`,
    [perCity],
  );

/** A neighborhood with its buildings, the biggest first. */
export async function findArea(city: string, slug: string): Promise<{ area: Area; pages: ProjectPage[] } | null> {
  "use cache";
  cacheLife("days");
  const [found] = await query<Omit<Area, "slug"> & { key: string }>("select key, parts, district, pages as buildings from areas where city = $1 and slug = $2", [city, slug]);
  if (!found) return null;
  const rows = await query<PageRow>(
    "select slug, data from projects where city = $1 and area_key = $2 and is_main order by size desc, key",
    [city, found.key],
  );
  const { parts, district, buildings } = found;
  return { area: { slug, parts, district, buildings }, pages: rows.map((await readerOf(city)).toPage) };
}

/** The closest other pages, nearest first. */
export async function nearestPages(city: string, slug: string, { lat, lon }: LatLon, count: number) {
  "use cache";
  cacheLife("days");
  const rows = await query<PageRow>(
    `select slug, data from projects where city = $1 and is_main and slug <> $2
     order by (lat - $3) ^ 2 + ((lon - $4) * cos(radians($3))) ^ 2, key limit $5`,
    [city, slug, lat, lon, count],
  );
  const { toPage } = await readerOf(city);
  return rows.map((row) => ({ page: toPage(row), distance: Math.round(distanceBetween({ lat, lon }, row.data)) }));
}

export async function areaOf(city: string, area: string[] | undefined): Promise<Area | null> {
  "use cache";
  cacheLife("days");
  const key = areaKey(area);
  if (!key) return null;
  const [found] = await query<Area>("select slug, parts, district, pages as buildings from areas where city = $1 and key = $2", [city, key]);
  return found ?? null;
}
