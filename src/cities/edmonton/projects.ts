import { properAddress, properCase } from "../canada-west/addresses";
import { floorsIn, homesIn, withDigits } from "../canada-west/descriptions";
import { day, earliest, groupBySharedKeys, largest, monthsAgo, positive, roundedPoint, sumKnown } from "../records";
import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import { siteAddress } from "./addresses";
import { datasets, edmonton, text } from "./open-data";

const ISSUED_SINCE = "2022-01-01";
const MONTHS_FINISHED_SHOWN = 12;
/** An approved development permit without a building permit by then was given up. */
const MONTHS_APPROVAL_SHOWN = 24;
/** The building permit is sometimes issued just before the development permit it belongs to. */
const DAYS_BEFORE_APPROVAL = 120;

/**
 * How long a building permit is shown while no occupancy date is known. The
 * city records that date for every house, for larger homes since 2024, and for
 * other buildings only now and then.
 */
const MONTHS_SHOWN = { house: 60, largeHousing: 36, otherBuilding: 24, demolition: 12 };

const MAJOR_ADDITION = 2_000_000;
const MAJOR_CONVERSION_HOMES = 5;
/** Below this, a new building without homes is a shed, a kiosk or a pump. */
const REAL_BUILDING = 500_000;

const BUILDING_COLUMNS = [
  "row_id", "issue_date", "job_category", "job_description", "building_type", "work_type", "construction_value",
  "units_added", "address", "neighbourhood", "latitude", "longitude", "occupancy_granted_date",
] as const;

const DEVELOPMENT_COLUMNS = [
  "city_file_number", "permit_date", "status", "description_of_development", "address", "neighbourhood",
  "latitude", "longitude",
] as const;

type BuildingRow = Partial<Record<(typeof BUILDING_COLUMNS)[number], string>> & { row_id: string; issue_date: string };
type DevelopmentRow = Partial<Record<(typeof DEVELOPMENT_COLUMNS)[number], string>> & {
  city_file_number: string;
  status: string;
};
type AddressRow = { house_number: string; street_name: string; latitude: string; longitude: string };

/** The list has a row per suite. All suites of one address together give its location. */
const ADDRESS_POINTS = {
  select: "house_number,street_name,avg(latitude) as latitude,avg(longitude) as longitude",
  where: "house_number is not null",
  group: "house_number,street_name",
  limit: 1_000_000,
};

const LINKED_BUILDING_COLUMNS = [
  "row_id", "address", "neighbourhood", "job_description", "building_type", "work_type", "units_added", "issue_date",
  "occupancy_granted_date", "construction_value",
];
const LINKED_DEVELOPMENT_COLUMNS = [
  "city_file_number", "status", "address", "neighbourhood", "description_of_development", "permit_date",
];

/** "694583011-002" is a development permit, "2-654157737" a row in the building permit list. */
const DEVELOPMENT_ID = /^\d{5,}-\d{3}$/;

/** Public link to the record. The city leaves names out of both lists. */
export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  DEVELOPMENT_ID.test(id)
    ? edmonton.recordPage(datasets.developmentPermits, LINKED_DEVELOPMENT_COLUMNS, { column: "city_file_number", value: id })
    : edmonton.recordPage(datasets.buildingPermits, LINKED_BUILDING_COLUMNS, { column: "row_id", value: id });

const clean = (description = "") => description.replace(/\s+/g, " ").replace(/^\W+/, "");

const HOUSES = "Single, Semi-detached & Rowhousing";
const NEW_WORK = /^\(01\)/;
/** "FOOTINGS AND FOUNDATIONS ONLY for a future apartment building": the first permit of a new building. */
const FIRST_STAGE_WORK = /footing|structural frame|excavation/i;
const NOT_A_BUILDING_TYPE = /temporary|hoarding|engineering|parkade/i;
const HOUSING_TYPE = /apartment|row house|mixed use|semi-detached|single detached/i;
const NOT_A_BUILDING =
  /\b(?:interior alterations?|exterior alterations?|change (?:of|the) use|modular|portable|temporar\w+|tent|canopy|gazebo|quonset|sea ?can|accessory|existing|shed|mezzanine|tower|enclosure|sales cent(?:re|er)|racking)\b/i;
const DEMOLISHES_A_BUILDING = /^to (?:complete the )?demoli(?:sh|tion of)\b(?! and construct| (?:an? |the |existing )*(?:accessory|(?:detached |attached )?garage|interior|partial|portion|\d+ end units))/i;

type BuildingFacts = Pick<
  BuildingRow,
  "job_category" | "job_description" | "building_type" | "work_type" | "construction_value" | "units_added"
>;

export function kindOfBuilding(row: BuildingFacts): ProjectKind | null {
  const { work_type: work = "", building_type: type = "" } = row;
  const description = clean(row.job_description);
  const homes = Number(row.units_added ?? 0);
  const value = Number(row.construction_value ?? 0);
  if (DEMOLISHES_A_BUILDING.test(description)) return "demolition";
  if (row.job_category === HOUSES) return NEW_WORK.test(work) ? "new_building" : null;
  if (row.job_category !== "Commercial Final" || NOT_A_BUILDING_TYPE.test(type)) return null;
  if (FIRST_STAGE_WORK.test(work)) return /\baddit\w+|\bparkade\b|\bplatform\b/i.test(description) ? null : "new_building";
  if (NEW_WORK.test(work)) {
    if (homes > 0) return "new_building";
    const isBuilding = !HOUSING_TYPE.test(type) && value >= REAL_BUILDING && !NOT_A_BUILDING.test(description);
    return isBuilding ? "new_building" : null;
  }
  if (/addition/i.test(work)) return value >= MAJOR_ADDITION && /\badditi?ons?\b/i.test(description) ? "conversion" : null;
  const addsHomes = homes >= MAJOR_CONVERSION_HOMES && (/add suites|convert non-res/i.test(work) || /\bconvert/i.test(description));
  return addsHomes ? "conversion" : null;
}

const NEW_PERMIT = /^(?:to (?:demolish and )?(?:construct|develop|build)|construction of \(a\) new building)\b/i;
const FIRST_BUILDING =
  /^.*?\b(?:buildings?|houses?|housing|dwellings?|duplex|apartments?|garden suite|residential (?:use|development))\b/i;
const NOT_A_NEW_BUILDING =
  /\b(?:alterations?|additions?|accessory|sales cent(?:re|er)|towers?|parking|deck|basement|secondary suites?|modular|temporary|fence|sign|hen|revis\w+|garage|existing|urban garden|tent|site|mezzanine)\b/i;
/** Changes to earlier approvals, and buildings that were there before the permit. */
const NOT_NEW_AT_ALL = /\b(?:revisions? to|existing(?: on site)?,? without permits|accessory to|portables?|quonset|parking facility)\b/i;

export function kindOfDevelopment(row: Pick<DevelopmentRow, "description_of_development">): ProjectKind | null {
  const description = clean(row.description_of_development);
  if (DEMOLISHES_A_BUILDING.test(description)) return null;
  // The words up to the first building say what is done to it. The rest lists garages, decks and porches.
  const start = NEW_PERMIT.test(description) && description.match(FIRST_BUILDING)?.[0];
  if (start && !NOT_A_NEW_BUILDING.test(start) && !NOT_NEW_AT_ALL.test(description)) return "new_building";
  const intoHomes = /^to (?:change the use|convert)\b.{0,160}\bto (?:an? |\w+ )*(?:multi-unit housing|apartment|residential use|\d+ dwelling|hotel)/i;
  return intoHomes.test(description) && (homesInDevelopment(description) ?? 0) >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
}

/** Counts the way the building permits do: a suite in the basement is a home too. */
export function homesInDevelopment(description: string) {
  const readable = withDigits(clean(description));
  const total = Number(readable.match(/\btotal of (\d+) dwellings?\b/i)?.[1]);
  if (total > 0) return total;
  const numbered = Number(readable.match(/\b(\d+)[ -]*(?:principal |unit |residential )?dwellings?\b/i)?.[1]);
  const building = readable.split(/ with | and to |\(/i)[0];
  const byType = [
    { pattern: /single detached house/i, homes: 1 },
    { pattern: /semi-?detached house/i, homes: 2 },
    { pattern: /multi-unit/i, homes: undefined },
    { pattern: /backyard hous|garden suite/i, homes: 1 },
  ].find(({ pattern }) => pattern.test(building))?.homes;
  const homes = positive(numbered) ?? byType;
  if (!homes) return undefined;
  const suites = readable.match(/\b(?:(\d+)|an?)[ -]*secondary suites?\b/i);
  // "Secondary Suite(s)" without a number could be any number.
  if (!suites && /\bsecondary suites?\b/i.test(readable)) return undefined;
  return homes + (suites ? Number(suites[1] ?? 1) : 0);
}

type Permit = Partial<LatLon> & {
  id: string;
  kind: ProjectKind;
  stage: Stage;
  isDevelopment: boolean;
  /** When the city approved it. Unknown for an application. */
  issued?: string;
  completed?: string;
  shownFor: number;
  address: string;
  neighbourhood?: string;
  homes?: number;
  /** From the text of a first-stage permit, which adds no homes by itself. */
  plannedHomes?: number;
  floors?: number;
  value: number;
};

const pointOf = (row: { latitude?: string; longitude?: string }): Partial<LatLon> => ({
  lat: Number(row.latitude) || undefined,
  lon: Number(row.longitude) || undefined,
});

function monthsShown(kind: ProjectKind, row: BuildingRow) {
  if (kind === "demolition") return MONTHS_SHOWN.demolition;
  if (row.job_category === HOUSES) return MONTHS_SHOWN.house;
  return HOUSING_TYPE.test(row.building_type ?? "") ? MONTHS_SHOWN.largeHousing : MONTHS_SHOWN.otherBuilding;
}

function fromBuilding(row: BuildingRow): Permit | null {
  const kind = kindOfBuilding(row);
  const address = siteAddress(row.address);
  if (!kind || !address) return null;
  const description = clean(row.job_description);
  return {
    id: row.row_id,
    kind,
    stage: row.occupancy_granted_date ? "finished" : "approved_to_build",
    isDevelopment: false,
    issued: day(row.issue_date),
    completed: day(row.occupancy_granted_date),
    shownFor: monthsShown(kind, row),
    address,
    neighbourhood: row.neighbourhood,
    homes: kind === "demolition" ? undefined : positive(row.units_added),
    plannedHomes: FIRST_STAGE_WORK.test(row.work_type ?? "") ? homesIn(description) : undefined,
    floors: kind === "new_building" ? floorsIn(description) : undefined,
    value: Number(row.construction_value ?? 0),
    ...pointOf(row),
  };
}

function fromDevelopment(row: DevelopmentRow): Permit | null {
  const kind = kindOfDevelopment(row);
  const address = siteAddress(row.address);
  if (!kind || !address) return null;
  const description = clean(row.description_of_development);
  return {
    id: row.city_file_number,
    kind,
    stage: row.status === "Approved" ? "plans_approved" : "proposed",
    isDevelopment: true,
    issued: row.status === "Approved" ? day(row.permit_date) : undefined,
    shownFor: MONTHS_APPROVAL_SHOWN,
    address,
    neighbourhood: row.neighbourhood,
    homes: homesInDevelopment(description),
    floors: kind === "new_building" ? floorsIn(description) : undefined,
    value: 0,
    ...pointOf(row),
  };
}

const isRecent = (permit: Permit) => !permit.issued || permit.issued >= monthsAgo(permit.shownFor);
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

const FURTHEST_FIRST: Stage[] = ["finished", "approved_to_build", "plans_approved", "proposed"];

/** The height in the approval, for building permits that do not mention it. Two heights are two buildings. */
function plannedFloors(developments: Permit[]) {
  const heights = new Set(developments.map((permit) => permit.floors).filter(Boolean));
  return heights.size === 1 ? [...heights][0] : undefined;
}

function describe(permits: Permit[], location: LatLon, developments: Permit[] = []): StoredProject {
  const [main] = permits.toSorted((a, b) => (b.homes ?? 0) - (a.homes ?? 0) || b.value - a.value);
  // Two applications for one site are usually two versions of it. Two building permits are two buildings.
  const homes = main.isDevelopment
    ? main.homes
    : (sumKnown(permits.map((permit) => permit.homes)) ?? largest(permits.map((permit) => permit.plannedHomes)));
  return {
    id: main.id,
    kind: main.kind,
    stage: FURTHEST_FIRST.find((stage) => permits.some((permit) => permit.stage === stage))!,
    address: properAddress(main.address),
    district: "Edmonton",
    floors: main.kind === "new_building" ? (largest(permits.map((permit) => permit.floors)) ?? plannedFloors(developments)) : undefined,
    homes,
    permittedOn: main.isDevelopment ? undefined : earliest(permits.map((permit) => permit.issued)),
    area: main.neighbourhood?.split(", ").map((name) => properCase(name)),
    ...roundedPoint(location.lat, location.lon),
  };
}

/** Everything filed for one site becomes one project. */
export function toProject(permits: Permit[], location: LatLon): StoredProject | null {
  const buildings = permits.filter((permit) => !permit.isDevelopment);
  const developments = permits.filter((permit) => permit.isDevelopment);
  // Of a large site only the buildings still to come are described, not the ones people already live in.
  const unfinished = buildings.filter((permit) => permit.stage !== "finished" && isRecent(permit));
  if (unfinished.length > 0) return describe(unfinished, location, developments);

  // An approval that already led to a building permit is history.
  const waiting = developments.filter(
    (permit) =>
      isRecent(permit) &&
      buildings.every(({ issued }) => !permit.issued || !issued || daysBetween(permit.issued, issued) < -DAYS_BEFORE_APPROVAL),
  );
  if (waiting.length > 0) return describe(waiting, location);

  // Finished houses are left out, there are thousands of them.
  const finished = buildings.filter(
    (permit) => permit.kind !== "demolition" && (permit.completed ?? "") >= monthsAgo(MONTHS_FINISHED_SHOWN),
  );
  const project = finished.length > 0 ? describe(finished, location, developments) : null;
  return project && (project.homes ?? 3) > 2 ? project : null;
}

/**
 * Applications carry no date, but their numbers go up. Those older than what
 * was being approved two years ago were left lying.
 */
function withoutAbandoned(rows: DevelopmentRow[]) {
  const fileNumber = (row: DevelopmentRow) => Number(row.city_file_number.split("-")[0]);
  const cutoff = monthsAgo(MONTHS_APPROVAL_SHOWN - 1);
  const oldest = rows
    .filter((row) => row.status === "Approved" && row.permit_date && row.permit_date < cutoff)
    .map(fileNumber)
    .sort((a, b) => a - b);
  const threshold = oldest[Math.floor(oldest.length / 2)] ?? 0;
  return rows.filter((row) => row.status === "Approved" || fileNumber(row) >= threshold);
}

/** Close to a third of the building permits lack a location. The city's address list has nearly all of them. */
async function fetchAddressPoints() {
  const rows = await edmonton.fetchRows<AddressRow>(datasets.addresses, ADDRESS_POINTS, 120_000);
  return rows.map((row) => ({ address: siteAddress(`${row.house_number} ${row.street_name}`), ...pointOf(row) }));
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const [buildingRows, developmentRows, addressPoints] = await Promise.all([
    edmonton.fetchAllRows<BuildingRow>(datasets.buildingPermits, {
      select: BUILDING_COLUMNS.join(","),
      where: `issue_date >= '${ISSUED_SINCE}' and (job_category in (${text(HOUSES)}, 'Commercial Final') or upper(job_description) like '%DEMOLISH%')`,
    }),
    edmonton.fetchAllRows<DevelopmentRow>(datasets.developmentPermits, {
      select: DEVELOPMENT_COLUMNS.join(","),
      where: `permit_type in ('Major Development Permit', 'Minor Development Permit', 'House Combo Permit') and (status in ('In Progress', 'Appealed') or (status = 'Approved' and permit_date >= '${monthsAgo(MONTHS_APPROVAL_SHOWN)}'))`,
    }),
    fetchAddressPoints(),
  ]);

  const permits = [
    ...buildingRows.map(fromBuilding),
    ...withoutAbandoned(developmentRows).map(fromDevelopment),
  ].filter((permit) => permit !== null);

  const points = new Map<string, LatLon>();
  for (const { address, lat, lon } of [...addressPoints, ...permits]) {
    if (address && lat && lon && !points.has(address)) points.set(address, { lat, lon });
  }

  return groupBySharedKeys(permits, (permit) => [`${permit.kind} ${permit.address}`]).flatMap((site) => {
    const location = points.get(site[0].address);
    const project = location && toProject(site, location);
    return project ? [project] : [];
  });
}
