import type { LatLon, ProjectKind, StoredProject } from "../types";
import { nameAt } from "../canada-east/boundaries";
import { fetchSql, portals, text } from "../canada-east/ckan";
import { slugify } from "@/lib/text";
import { tidyAddress } from "./addresses";
import { addsHomes, isNewBuildingInstead, isSmallStructure, readFloors } from "./descriptions";
import { districtName, fetchNeighbourhoods } from "./districts";
import { fetchPlaces } from "./places";

const PERMITS = "5232a72d-235a-48eb-ae20-bb9d501300ad";

const FIELDS = [
  "id_permis", "date_debut", "date_emission", "emplacement", "arrondissement", "code_type_base_demande",
  "description_type_demande", "description_categorie_batiment", "nature_travaux", "nb_logements", "longitude", "latitude",
] as const;

export type PermitRow = Record<(typeof FIELDS)[number], string | null>;

/**
 * The city never says when the work is done. After this many months a project
 * is taken to be finished. Demolitions are quick, large buildings are not.
 */
const MONTHS_SHOWN: Record<ProjectKind, number> = { new_building: 36, conversion: 36, demolition: 18 };
const MONTHS_SHOWN_WHEN_LARGE = 48;
const LARGE = 50;

/** The city's own table with this one permit in it. It has no columns with names. */
const PERMIT_TABLE = `${portals.montreal}/dataset/permis-construction/resource/${PERMITS}/view/9d3cda35-dbb0-49e8-afee-b0176ad037df`;

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) => `${PERMIT_TABLE}?filters=id_permis:${id}`;

const homesOf = (row: PermitRow) => Math.max(0, Number(row.nb_logements) || 0);

/** Every borough names its permits in its own way. */
const NEW_BUILDING = /^(?:co ?-? ?)?construction(?: b[âa]t\.principal)?$|^nouveau b[âa]timent$/i;
const EXTENSION = /agrandi|transfo|r[ée]no|travaux/i;
const OUTBUILDING = /d[ée]pendance|accessoire|garage|serre|bateau/i;
const MANY_HOMES = 3;

/** What the permit is for, or null for the many that are not a project of their own. */
export function kindOf(row: PermitRow): ProjectKind | null {
  const type = row.description_type_demande?.trim() ?? "";
  const about = row.nature_travaux ?? "";
  if (OUTBUILDING.test(type) || OUTBUILDING.test(row.description_categorie_batiment ?? "")) return null;
  if (row.code_type_base_demande === "DE") {
    const isWhole = !isSmallStructure(about) || /b[âa]timent (?!accessoire|compl[ée]mentaire)/i.test(about);
    return isWhole && !/partiel|une partie d/i.test(about) ? "demolition" : null;
  }
  if (row.code_type_base_demande === "CO" && NEW_BUILDING.test(type)) return isSmallStructure(about) ? null : "new_building";
  if (homesOf(row) < MANY_HOMES || !EXTENSION.test(type) || !addsHomes(about)) return null;
  return isNewBuildingInstead(about) ? "new_building" : "conversion";
}

function monthsAgo(months: number) {
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.toISOString().slice(0, 10);
}

export const isStillShown = ({ kind, homes = 0, permittedOn = "" }: Pick<StoredProject, "kind" | "homes" | "permittedOn">) =>
  permittedOn >= monthsAgo(homes >= LARGE ? MONTHS_SHOWN_WHEN_LARGE : MONTHS_SHOWN[kind]);

/** Placeholders for a site without a number yet. */
const HIGHEST_NUMBER = 30_000;

type Draft = Omit<StoredProject, "lat" | "lon"> & Partial<LatLon>;

export function toDraft(row: PermitRow): Draft | null {
  const kind = kindOf(row);
  const district = districtName(row.arrondissement ?? "");
  const address = tidyAddress(row.emplacement ?? "");
  const number = parseInt(address);
  if (!kind || !district || !row.id_permis || !(number > 0 && number < HIGHEST_NUMBER)) return null;
  return {
    id: row.id_permis,
    kind,
    // Only permits that have been issued are published.
    stage: "approved_to_build",
    address,
    district,
    floors: kind === "new_building" ? readFloors(row.nature_travaux ?? "") : undefined,
    homes: kind === "demolition" ? undefined : homesOf(row) || undefined,
    filedOn: row.date_debut ?? undefined,
    permittedOn: row.date_emission ?? undefined,
    lat: Number(row.latitude) || undefined,
    lon: Number(row.longitude) || undefined,
  };
}

/** Permits get renewed. The newest one stays, and an older one fills in what it leaves out. */
export function mergeRenewals(drafts: Draft[]) {
  const byPlace = new Map<string, Draft>();
  for (const draft of drafts.toSorted((a, b) => (b.permittedOn ?? "").localeCompare(a.permittedOn ?? ""))) {
    const key = `${draft.kind}|${draft.address}|${draft.district}`;
    const newer = byPlace.get(key);
    if (!newer) {
      byPlace.set(key, draft);
      continue;
    }
    newer.floors ??= draft.floors;
    newer.homes ??= draft.homes;
    newer.lat ??= draft.lat;
    newer.lon ??= draft.lon;
    if (draft.filedOn && draft.filedOn < (newer.filedOn ?? "9")) newer.filedOn = draft.filedOn;
  }
  return [...byPlace.values()];
}

const AT_ONCE = 6;

/** Some permits lack coordinates. Most of their addresses are in the city's address list. */
async function locate(drafts: Draft[]) {
  const lost = drafts.filter(({ lat, lon }) => !lat || !lon);
  for (let i = 0; i < lost.length; i += AT_ONCE) {
    await Promise.all(
      lost.slice(i, i + AT_ONCE).map(async (draft) => {
        const same = (await fetchPlaces(draft.address)).find(
          ({ label, district }) => district === draft.district && slugify(label) === slugify(draft.address),
        );
        draft.lat = same?.lat;
        draft.lon = same?.lon;
      }),
    );
  }
}

/** Six digits are about 10 cm. */
const rounded = (degrees: number) => Number(degrees.toFixed(6));

/** Every new building, demolition and major conversion with a recent permit. */
export async function downloadProjects(): Promise<StoredProject[]> {
  const [rows, neighbourhoods] = await Promise.all([
    fetchSql<PermitRow>(
      `SELECT ${FIELDS.map((field) => `"${field}"`).join(",")} FROM "${PERMITS}" ` +
        `WHERE date_emission >= ${text(monthsAgo(MONTHS_SHOWN_WHEN_LARGE))} ` +
        `AND (code_type_base_demande IN ('CO','DE') ` +
        // At least three homes, as text.
        `OR code_type_base_demande = 'TR' AND nb_logements ~ '^([3-9]|[1-9][0-9]+)$')`,
    ),
    fetchNeighbourhoods(),
  ]);
  const drafts = mergeRenewals(rows.map(toDraft).filter((draft) => draft !== null)).filter(isStillShown);
  await locate(drafts);
  return drafts.flatMap(({ lat, lon, ...draft }) => {
    if (!lat || !lon) return [];
    const area = nameAt(neighbourhoods, { lat, lon });
    return [{ ...draft, lat: rounded(lat), lon: rounded(lon), area: area?.split("/") }];
  });
}
