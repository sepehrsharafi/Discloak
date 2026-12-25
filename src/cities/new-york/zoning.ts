import { distanceBetween } from "@/lib/geo";
import { day, monthsAgo } from "../records";
import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { buildingAddress } from "./addresses";
import { fetchLotRecords, type LotRecord } from "./lot-records";
import { boroughOf, lotIdFromNumber } from "./lots";
import { findSpot } from "./places";
import { datasets, fetchAllRows, fetchInBatches, fetchRows, tableUrl, text } from "./socrata";
import { normalizeStreet } from "./streets";

/** Large buildings often need the City Planning Commission before they can ask for a permit. */

const MONTHS_SHOWN = 48;
/** How many addresses are looked up at once. */
const AT_ONCE = 10;

/** What the link to the public record shows. The name, the description and the applicant can be people, so they are left out. */
const SHOWN_COLUMNS = [
  "project_id", "public_status", "project_status", "current_milestone", "current_milestone_date", "borough",
  "community_district", "app_filed_date", "certified_referred", "approval_date", "ulurp_numbers",
] as const;

export type ZoningRow = Partial<Record<(typeof SHOWN_COLUMNS)[number] | "project_brief", string>> & {
  project_id: string;
  project_name: string;
  project_status: string;
};

/** Building filings are numbered "B00000001-I1", zoning applications "2026M0108" or "P2017X0311". */
export const isZoningId = (id: string) => /^P?\d{4}[A-Z]\d+$/.test(id);

export const zoningSourceUrl = (id: string) =>
  tableUrl(datasets.zoning, { select: SHOWN_COLUMNS.join(","), where: `project_id=${text(id)}` });

export function stageOfZoning(
  row: Pick<ZoningRow, "project_status" | "public_status" | "approval_date" | "app_filed_date" | "current_milestone_date">,
  tooOld = monthsAgo(MONTHS_SHOWN),
): Stage | null {
  if (!/^(?:active|on-hold|complete)$/i.test(row.project_status)) return null;
  const isOpen = /^(?:filed|noticed|in public review)$/i.test(row.public_status ?? "") && row.project_status !== "Complete";
  if (!isOpen) return row.approval_date && row.approval_date >= tooOld ? "plans_approved" : null;
  if ((row.current_milestone_date ?? row.app_filed_date ?? "") < tooOld) return null;
  return row.project_status === "On-Hold" ? "on_hold" : "proposed";
}

/* ---------- What it is about ---------- */

const THING = "(?:buildings?|developments?|residences?|homes?|towers?|campus|dwellings?|townhouses?|houses?|hotel|school|hospital|facility|dormitory|project)";
const NEW_BUILDING = new RegExp(
  [
    `\\bnew\\b[^.]{0,140}?\\b${THING}\\b`,
    `\\b(?:develop|construct|build(?:ing)?|developments? totaling|facilitate (?:an? )?(?:two|three|four|\\d+[- ]units?))\\b[^.]{0,80}?\\b(?:residences?|homes?|buildings?|units|dus?)\\b`,
    `\\b(?:development|construction|redevelopment) of (?:an?|one|two|three|four|five|six|seven|eight|nine|ten|\\d+|approximately|the|mixed)\\b[^.]{0,120}?\\b(?:${THING}|units|dus?)\\b`,
    `\\b(?:\\d+|\\w+)[- ]stor(?:y|ies)\\b[^.]{0,90}?\\b(?:building|development|residence|tower)\\b`,
    "\\b(?:mixed[- ]use|residential|commercial|predominantly \\w+)(?:,? [\\w-]+)? development\\b",
  ].join("|"),
  "i",
);
const OLD_BUILDING = /\b(?:enlarge\w*|addition of an?|conver(?:t|sion)\w*|adaptive reuse|alteration|vertical addition|existing (?:[\w-]+ ){0,4}(?:building|home|house|residence|dwelling)s?)\b/i;
/** Cafés in plazas, decks behind houses, and changes to maps, shops and streets. */
const NO_BUILDING =
  /\b(?:open[- ]air caf[eé]|caf[eé]|kiosk|deck|swimming pool|in-ground pool|driveway|signage?|signs|business improvement|\bBID\b|curb cut|plaza (?:design|redesign|reduction)|design changes?|microtunnel|solid waste|office space for|landscap\w+|retaining wall|text amendment to (?:allow|create) citywide|citywide|bike|ramps|legaliz\w+|street ?wall transparency|parking facility|new streets?|purchase of|continued use|isolation unit|yard amenities|patio|to acquire|acquisition of (?:an? )?existing|garage (?:in|within) an existing)\b/i;
/** Paperwork for buildings that stand already. */
const OLD_PAPERS = /\b(?:cancel\w*|terminat\w+)\b[^.]{0,60}\bdeclaration\b/i;
const MAJOR_CONVERSION_HOMES = 5;

/** The part of a description that says what is to be built. */
const purposeOf = (brief: string) => brief.slice(Math.max(0, brief.search(/\b(?:to (?:facilitate|allow|permit|construct|develop)|in order to|would facilitate)\b/i)));

/** "357 dwelling units (including 89 income-restricted units)" are 357 homes, and so are "(357 DUs, 89 MIH)". */
const SHARE =
  /(?:[(,;]\s*(?:(?:including|of which|with)\s+)?|\b(?:including|of which)\s+|(?<=\b(?:units?|DUs?|apartments?)) with\s+)(?:approx(?:imately|\.)?\s+|~)?\d[\d,]*%?(?:\s?[-–]\s?\d+)?[\s-]+(?:(?:of which|units|DU['’]?s?|will be|would be|set aside(?: for)?|being|are|permanently|under)\s+){0,4}(?:MIH|income|affordable|supportive|AIRS|rent)\b[\w\s-]*/gi;
const withoutShares = (brief: string) => brief.replace(/\s+/g, " ").replace(SHARE, " ");

const COUNTS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const countOf = (word: string) => Number(word) || COUNTS.indexOf(word.toLowerCase()) + 1;
/** "Four new two-family homes" are eight homes. */
const FAMILY_HOMES = new RegExp(
  `\\b(\\d+|${COUNTS.join("|")})\\)? (?:(?:new|detached|semi-detached|attached|proposed),? ){0,3}(single|${COUNTS.join("|")})[- ]family (?:\\w+ ){0,2}(?:homes|residences|dwellings|houses|buildings)\\b`,
  "i",
);

export function homesOf(brief: string) {
  const purpose = purposeOf(withoutShares(brief));
  const [, buildings, families] = purpose.match(FAMILY_HOMES) ?? [];
  if (buildings) return countOf(buildings) * Math.max(1, countOf(families));
  // "A new development, including 326 affordable units" has no other homes.
  return homesIn(purpose) ?? (/\d affordable (?:housing )?units/i.test(brief) ? homesIn(purposeOf(brief)) : undefined);
}

export function kindOfZoning(brief = ""): ProjectKind | null {
  if (OLD_PAPERS.test(brief) && !/facilitate/i.test(brief)) return null;
  const purpose = purposeOf(withoutShares(brief));
  const match = purpose.match(NEW_BUILDING);
  const [created, old] = [match?.index ?? -1, purpose.search(OLD_BUILDING)];
  const end = created + (match?.[0].length ?? 0);
  const isOld = old >= 0 && (created < 0 || old < end || /^ *\((?:conversion|enlargement)/i.test(purpose.slice(end)));
  if (isOld) return (homesOf(brief) ?? 0) >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
  const other = purpose.search(NO_BUILDING);
  return !match || (other >= 0 && other < end) ? null : "new_building";
}

/* ---------- Where it is ---------- */

const STREET =
  "(?:(?:[NSEW]\\.?|North|South|East|West) )?" +
  "(?:Avenue [A-Z]\\b|Avenue of the Americas|(?:The )?Bowery\\b|Broadway\\b|" +
  "(?:(?:[A-Z][\\w'’.]*|\\d+(?:st|nd|rd|th)?|of|the) ){1,4}?(?:Street|St|Avenue|Ave|Road|Rd|Place|Pl|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct|Parkway|Pkwy|Terrace|Plaza|Square|Turnpike|Concourse|Highway|Loop|Way|Slip|Walk)\\b)" +
  "(?: (?:North|South|East|West)\\b)?";
const ADDRESS = new RegExp(`(?<![\\w-])(\\d{1,5}(?: ?[-–] ?\\d{1,5})?) (${STREET})`, "g");

export type Site = { houseNumber: string; street: string; address: string };

/** Addresses in the order in which they are likely to be the site: "at 893 Eagle Avenue", then the name of the project. */
export function sitesIn({ project_name, project_brief = "" }: Pick<ZoningRow, "project_name" | "project_brief">, borough: string): Site[] {
  const brief = project_brief.replace(/\s+/g, " ").replace(/’/g, "'");
  const found = [...brief.matchAll(ADDRESS)].map((match) => ({ match, isAt: /\bat (?:the )?$/i.test(brief.slice(0, match.index)) }));
  const ordered = [...found.filter(({ isAt }) => isAt), ...found.filter(({ isAt }) => !isAt)].map(({ match }) => match);
  const all = [...ordered.slice(0, 1), ...project_name.matchAll(ADDRESS), ...ordered.slice(1)].map(([, numbers, street]) => {
    const [first, last] = numbers.split(/ ?[-–] ?/);
    // House numbers in Queens have a dash. Elsewhere it joins the first and the last of a row.
    const houseNumber = last && borough !== "Queens" ? first : numbers.replace(/ ?[-–] ?/, "-");
    return { houseNumber, street, address: buildingAddress(last ? `${first}-${last}` : first, street) };
  });
  return [...new Map(all.map((site) => [normalizeStreet(site.address), site])).values()];
}

type Spot = LatLon & { lotId?: string };
type Lots = Map<string, LotRecord>;

/** Looks an address up, and only believes it when it lies on a block of the application. */
async function locate(sites: Site[], borough: string, lotIds: string[]): Promise<(Spot & { address: string }) | null> {
  const blocks = new Set(lotIds.map((lotId) => lotId.slice(0, 6)));
  for (const { houseNumber, street, address } of sites) {
    const spot = await findSpot(`${houseNumber} ${street}, ${borough}`);
    if (!spot || spot.district !== borough || !spot.name.toUpperCase().startsWith(`${houseNumber.toUpperCase()} `)) continue;
    if (blocks.size > 0 && !(spot.lotId && blocks.has(spot.lotId.slice(0, 6)))) continue;
    return { lat: spot.lat, lon: spot.lon, lotId: lotIdFromNumber(spot.lotId), address };
  }
  return null;
}

/** An application for a single lot is about that lot, also when nobody wrote down the address. */
function onlyLot(lotIds: string[], lots: Lots) {
  const [lotId] = lotIds;
  const lot = lotIds.length === 1 ? lots.get(lotId) : undefined;
  const [, houseNumber, street] = lot?.address?.match(/^(\d[\dA-Z-]*) (.+)$/) ?? [];
  // Some lots only have the name of a street that is a number itself: "61 AVENUE".
  const isAddress = street && !/^(?:AVENUE|STREET|ROAD|PLACE|DRIVE|LANE|COURT|TERRACE)$/i.test(street);
  return lot?.lat && lot.lon && isAddress ? { lat: lot.lat, lon: lot.lon, lotId, address: buildingAddress(houseNumber, street) } : null;
}

/* ---------- What became of it ---------- */

export type BuildingFiling = LatLon & { kind: ProjectKind; lotId?: string; filedOn?: string; floors?: number; homes?: number };

/** Meters. Closer than this, two pins can mean the same building, and closer than the second they always do. */
const SAME_SPOT = 35;
const SAME_DOOR = 12;
/** A building is often filed for while the zoning is still being decided, or gets a last permission when it is nearly done. */
const MONTHS_FILED_AHEAD = 36;
const MONTHS_BUILT_AHEAD = 120;

/** How much smaller one is than the other, as a share. Unknown when either has no size. */
function likeness(a: BuildingFiling, b: BuildingFiling) {
  const [x, y] = a.homes && b.homes ? [a.homes, b.homes] : [a.floors, b.floors];
  return x && y ? { ofFirst: x / y, both: Math.min(x, y) / Math.max(x, y) } : { ofFirst: 1, both: 1 };
}

/**
 * Whether somebody has asked for a permit for this building since. From then on, that filing tells the story.
 * `shown` are the filings on the map, `permitted` also those of buildings that are finished.
 */
export function hasBeenFiled(project: StoredProject, lotIds: string[], shown: BuildingFiling[], permitted: BuildingFiling[]) {
  const isHere = (filing: BuildingFiling) => {
    const distance = distanceBetween(filing, project);
    const isOnItsLots = !filing.lotId || lotIds.length === 0 || lotIds.includes(filing.lotId);
    const isAlike = Boolean(project.homes && filing.homes) && likeness(filing, project).both >= 0.95;
    return distance <= SAME_DOOR || (distance <= SAME_SPOT && (isOnItsLots || isAlike));
  };
  const isItsLot = ({ kind, lotId }: BuildingFiling) => kind === project.kind && Boolean(lotId) && lotId === project.lotId;
  // An owner can settle for a smaller building without new zoning. An older, smaller plan is what the application replaces.
  const isTheNewerPlan = (filing: BuildingFiling) => isItsLot(filing) && (filing.filedOn ?? "") >= (project.filedOn ?? "");
  // An application covers its neighbors too, whose own small buildings are something else.
  const isOneOfItsLots = ({ kind, lotId }: BuildingFiling) => kind === project.kind && Boolean(lotId) && lotIds.includes(lotId!);
  const isLargeEnough = (filing: BuildingFiling) => likeness(filing, project).ofFirst >= 0.5;

  const began = project.permittedOn ?? project.filedOn;
  const since = (months: number) => (began ? monthsAgo(months, new Date(began)) : "");
  const [recently, longAgo] = [since(MONTHS_FILED_AHEAD), since(MONTHS_BUILT_AHEAD)];
  return (
    shown.some((filing) => isTheNewerPlan(filing) || ((isHere(filing) || isOneOfItsLots(filing)) && isLargeEnough(filing))) ||
    permitted.some((filing) => {
      const filedOn = filing.filedOn ?? "";
      if (filedOn >= recently && isOneOfItsLots(filing) && isLargeEnough(filing)) return true;
      // Another building may have stood here for years. Only one of the same size is this one.
      return filedOn >= longAgo && (isHere(filing) || isItsLot(filing)) && likeness(filing, project).both >= 0.85;
    })
  );
}

type FilingRow = Partial<Record<"bbl" | "job_type" | "filed" | "lat" | "lon" | "floors" | "homes", string>>;

const toFiling = (row: FilingRow, filedOn: string | undefined): BuildingFiling => ({
  kind: /^(?:NB|New Building)$/.test(row.job_type ?? "") ? "new_building" : "conversion",
  lotId: lotIdFromNumber(row.bbl),
  lat: Number(row.lat),
  lon: Number(row.lon),
  filedOn,
  floors: Number(row.floors) || undefined,
  homes: Number(row.homes) || undefined,
});

/** Buildings on these lots that have had a permit, also the finished ones that the site does not show. */
async function permittedOn(lotIds: string[]): Promise<BuildingFiling[]> {
  const inLots = (batch: string[]) => `bbl in (${batch.map(text).join(",")})`;
  const [rows, olderRows] = await Promise.all([
    fetchInBatches(lotIds, (batch) =>
      fetchRows<FilingRow>(datasets.projects, {
        select: "bbl,job_type,filing_date as filed,latitude as lat,longitude as lon,proposed_no_of_stories as floors,proposed_dwelling_units as homes",
        where: `job_type in ('New Building', 'Alteration CO') and first_permit_date is not null and job_filing_number like '%-I1' and ${inLots(batch)}`,
      }),
    ),
    fetchInBatches(lotIds, (batch) =>
      fetchRows<FilingRow>(datasets.olderFilings, {
        select: "bbl,job_type,pre__filing_date as filed,gis_latitude as lat,gis_longitude as lon,proposed_no_of_stories as floors,proposed_dwelling_units as homes",
        // Partial permit, entire permit, completed, signed off.
        where: `job_type='NB' and doc__='01' and withdrawal_flag='0' and job_status in ('Q', 'R', 'U', 'X') and ${inLots(batch)}`,
      }),
    ),
  ]);
  return [
    ...rows.map((row) => toFiling(row, day(row.filed))),
    ...olderRows.map((row) => {
      const [month, date, year] = (row.filed ?? "").split("/");
      return toFiling(row, year && `${year}-${month}-${date}`);
    }),
  ];
}

/* ---------- All together ---------- */

export function toProject(row: ZoningRow, spot: Spot & { address: string }, borough: string): StoredProject | null {
  const [kind, stage] = [kindOfZoning(row.project_brief), stageOfZoning(row)];
  if (!kind || !stage) return null;
  const purpose = purposeOf(withoutShares(row.project_brief ?? ""));
  return {
    id: row.project_id,
    kind,
    stage,
    zoning: true,
    address: spot.address,
    district: borough,
    lotId: spot.lotId,
    floors: kind === "new_building" ? floorsIn(purpose) : undefined,
    homes: homesOf(row.project_brief ?? ""),
    filedOn: day(row.app_filed_date),
    lat: Number(spot.lat.toFixed(6)),
    lon: Number(spot.lon.toFixed(6)),
  };
}

/** Meters. The closest project that is already on the map lends its neighborhood. */
const SAME_NEIGHBORHOOD = 400;

function areaAt(spot: LatLon, projects: StoredProject[]) {
  const near = projects.filter((project) => project.area).map((project) => ({ area: project.area, distance: distanceBetween(spot, project) }));
  const [closest] = near.sort((a, b) => a.distance - b.distance);
  return closest && closest.distance <= SAME_NEIGHBORHOOD ? closest.area : undefined;
}

/** Buildings that so far only exist in a zoning application. `filed` are the projects with a filing of their own. */
export async function downloadZoning(filed: StoredProject[]): Promise<StoredProject[]> {
  const rows = (
    await fetchAllRows<ZoningRow>(datasets.zoning, {
      select: [...SHOWN_COLUMNS, "project_name", "project_brief"].join(","),
      where: `project_status in ('Active', 'On-Hold') or (project_status = 'Complete' and approval_date >= '${monthsAgo(MONTHS_SHOWN)}')`,
    })
  ).filter((row) => row.borough && stageOfZoning(row) && kindOfZoning(row.project_brief));

  const lotRows = await fetchInBatches(rows.map((row) => row.project_id), (batch) =>
    fetchRows<{ project_id: string; bbl?: string }>(datasets.zoningLots, { select: "project_id,bbl", where: `project_id in (${batch.map(text).join(",")})` }),
  );
  const lotsOf = new Map<string, string[]>();
  for (const { project_id, bbl } of lotRows) {
    const lotId = lotIdFromNumber(bbl);
    if (lotId) lotsOf.set(project_id, [...(lotsOf.get(project_id) ?? []), lotId]);
  }
  const allLots = [...new Set([...lotsOf.values()].flat())];
  const [lots, permitted] = await Promise.all([fetchLotRecords(allLots), permittedOn(allLots)]);
  const shown = filed.filter(({ kind }) => kind !== "demolition");

  const filings: Filing[] = [];
  for (let start = 0; start < rows.length; start += AT_ONCE) {
    const batch = await Promise.all(
      rows.slice(start, start + AT_ONCE).map(async (row): Promise<Filing | null> => {
        const lotIds = lotsOf.get(row.project_id) ?? [];
        const borough = lotIds[0] ? boroughOf(lotIds[0]) : row.borough!;
        const spot = (await locate(sitesIn(row, borough), borough, lotIds)) ?? onlyLot(lotIds, lots as Lots);
        const project = spot && toProject(row, spot, borough);
        if (!project || hasBeenFiled({ ...project, permittedOn: day(row.approval_date) }, lotIds, shown, permitted)) return null;
        return { project: { ...project, area: areaAt(project, filed) }, keys: [`${project.address} ${borough}`, ...(project.lotId ? [project.lotId] : [])] };
      }),
    );
    filings.push(...batch.filter((filing) => filing !== null));
  }
  return onePerSite(filings);
}
