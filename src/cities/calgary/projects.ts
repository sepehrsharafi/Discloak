import { properAddress, properCase } from "../canada-west/addresses";
import { floorsIn } from "../canada-west/descriptions";
import { day, earliest, groupBySharedKeys, largest, monthsAgo, positive, roundedPoint, sumKnown } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { calgary, datasets } from "./open-data";

/** Applications before this date are mostly abandoned or long finished. */
const APPLIED_SINCE = "2022-01-01";
const MONTHS_FINISHED_SHOWN = 12;
/** Demolition permits often stay open in the records long after the building is gone. */
const MONTHS_DEMOLITION_SHOWN = 24;
/** The building permit is sometimes filed a little before the development permit it belongs to. */
const DAYS_BEFORE_APPROVAL = 120;

/** Below this, an addition is a canopy, a mezzanine or a small extension. */
const MAJOR_ADDITION = 2_000_000;
/** Below this, a new building without homes is a shed, a kiosk or a pump, unless it has a development permit. */
const REAL_BUILDING = 500_000;
const MAJOR_CONVERSION_HOMES = 5;

const BUILDING_COLUMNS = [
  "permitnum", "statuscurrent", "applieddate", "issueddate", "completeddate", "permittype", "permitclass",
  "workclass", "description", "housingunits", "estprojectcost", "originaladdress", "locationaddresses",
  "communityname", "point",
] as const;

const DEVELOPMENT_COLUMNS = [
  "permitnum", "statuscurrent", "category", "description", "decision", "applieddate", "mustcommencedate",
  "address", "locationaddresses", "communityname", "point",
] as const;

type Row<Column extends string> = Partial<Record<Exclude<Column, "point">, string>> & {
  permitnum: string;
  statuscurrent: string;
  /** The separate latitude and longitude of development permits are rounded to about 100 m. */
  point?: { coordinates: [lon: number, lat: number] };
};
type BuildingRow = Row<(typeof BUILDING_COLUMNS)[number]>;
type DevelopmentRow = Row<(typeof DEVELOPMENT_COLUMNS)[number]>;

/** Both lists also name applicants, who can be private people. The links leave them out. */
const LINKED_BUILDING_COLUMNS = [
  "permitnum", "statuscurrent", "originaladdress", "communityname", "permitclass", "workclass", "description",
  "housingunits", "applieddate", "issueddate", "completeddate", "estprojectcost",
];
const LINKED_DEVELOPMENT_COLUMNS = [
  "permitnum", "statuscurrent", "address", "communityname", "category", "description", "decision", "applieddate",
  "mustcommencedate",
];

/** Public link to the record. The city's development map would be nicer, but it does not find every permit. */
export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  id.startsWith("DP")
    ? calgary.recordPage(datasets.developmentPermits, LINKED_DEVELOPMENT_COLUMNS, { column: "permitnum", value: id })
    : calgary.recordPage(datasets.buildingPermits, LINKED_BUILDING_COLUMNS, { column: "permitnum", value: id });

export function stageOfBuilding(row: Pick<BuildingRow, "statuscurrent" | "issueddate">): Stage | null {
  const status = row.statuscurrent;
  if (/cancel|refused|expired/i.test(status)) return null;
  if (/completed|file closed/i.test(status)) return "finished";
  if (/hold/i.test(status)) return "on_hold";
  return row.issueddate ? "approved_to_build" : "proposed";
}

export function stageOfDevelopment(
  row: Pick<DevelopmentRow, "statuscurrent" | "decision" | "mustcommencedate">,
  today = monthsAgo(0),
): Stage | null {
  const status = row.statuscurrent;
  if (/cancel|refused|lapsed|expired|revoked|inactive/i.test(status)) return null;
  if (/hold/i.test(status)) return "on_hold";
  // "Released" can follow a refusal that was overturned on appeal.
  const approved = status === "Released" || (row.decision === "Approval" && !/under review|pending (?:decision|appeal)/i.test(status));
  if (!approved) return "proposed";
  // Past this date without a building permit, the approval is void.
  return row.mustcommencedate && row.mustcommencedate < today ? null : "plans_approved";
}

const NOT_A_BUILDING =
  /\b(?:portable|modular|temporary|tents?|canopy|garages?|crane|accessory|fit[ -]?(?:out|up)|tenant|enclosure|shed|mezzanine|switchgear|turbine|small)\b/i;
/** "New Secondary Suite" and "Finishing Basement", in a building that stands already. */
const FINISHED_BASEMENT = /^\W*(?:new )?(?:secondary suite|(?:finishing )?basement)/i;
const HOMES_CLASS = /^1[1-7]\d\d\b/;
const SUITE_BEHIND_A_HOUSE = /^111[34]\b/;
const EXCLUDED_CLASS = /accessory building|special function|parking garage/i;

export function kindOfBuilding(
  row: Pick<BuildingRow, "permittype" | "permitclass" | "workclass" | "description" | "housingunits" | "estprojectcost">,
): ProjectKind | null {
  const { permitclass = "", description = "", workclass } = row;
  const homes = Number(row.housingunits ?? 0);
  const cost = Number(row.estprojectcost ?? 0);
  if (row.permittype === "Demolition") return /garage|improvements/i.test(permitclass) ? null : "demolition";
  if (row.permittype === "Single Construction Permit") return workclass === "New" ? "new_building" : null;
  if (SUITE_BEHIND_A_HOUSE.test(permitclass)) return workclass === "New" ? "new_building" : null;
  if (!row.permittype?.startsWith("Commercial") || EXCLUDED_CLASS.test(permitclass)) return null;
  if (/conversion/i.test(permitclass) && workclass !== "New") {
    return homes >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
  }
  if (workclass === "Addition") {
    return cost >= MAJOR_ADDITION && !NOT_A_BUILDING.test(description) ? "conversion" : null;
  }
  if (workclass !== "New") return null;
  if (homes > 0) return FINISHED_BASEMENT.test(description) ? null : "new_building";
  if (HOMES_CLASS.test(permitclass)) return null;
  return NOT_A_BUILDING.test(description) ? null : "new_building";
}

const BUILDING_CATEGORY = /^(?:Residential - (?:New Single|Contextual|Multi-Family)|Commercial -|Industrial -|Mixed Use -)/;
/** Things that come with a building, or stand without one. */
const NOT_A_BUILDING_USE =
  /^$|^(?:basement |new: )?(?:accessory|sign|class [a-e] sign|secondary suite|relaxation|outdoor|temporary|drive through|retaining|landscaping|park\b|parking|storage yard|vehicle storage|changes to|amenity|natural area|cemetery|pits|setback|\d+ building|utilit)/i;

const partsOf = (description: string) => description.replace(/\([^)]*\)?/g, "").split(/;|(?=\b(?:EXTERIOR RENOVATIONS|CHANGE OF USE|CHANGES TO SITE PLAN|ADDITION|RELAXATION):)/);

/** Descriptions follow a pattern: "NEW: TOWNHOUSE (1 BUILDING), SECONDARY SUITE (4 SUITES); ADDITION: ...". */
export function kindOfDevelopment(row: Pick<DevelopmentRow, "category" | "description" | "address">): ProjectKind | null {
  const { category = "", description = "", address = "" } = row;
  const newUses = partsOf(description)
    .filter((part) => part.trim().startsWith("NEW:"))
    .flatMap((part) => part.trim().slice(4).split(","))
    .map((use) => use.trim());

  if (/BACKYARD SUITE/.test(newUses.join())) return "new_building";
  if (BUILDING_CATEGORY.test(category) && !/renovations/i.test(category) && newUses.some((use) => !NOT_A_BUILDING_USE.test(use))) {
    return "new_building";
  }
  const wholeBuilding = !address.startsWith("#") && /EXTERIOR RENOVATIONS|CONVERSION/.test(description);
  const intoHomes = /CHANGE OF USE: *(?:DWELLING UNITS?|MULTI-RESIDENTIAL DEVELOPMENT|HOTEL)\b/.test(description);
  return wholeBuilding && intoHomes && !/ADDITIONAL|ADDING|GARAGE/.test(description) ? "conversion" : null;
}

const HOMES_BY_USE: [use: RegExp, homes: number][] = [
  [/\bSINGLE[- ]DETACHED DWELLING\b/, 1],
  [/\b(?:SEMI[- ]DETACHED|DUPLEX) DWELLING\b/, 2],
  [/\bBACKYARD SUITE\b/, 1],
];

/** "(1 BUILDING, 88 UNITS)", or the kind of house. The city does not count basement suites as homes here. */
export function homesInDevelopment(description = "") {
  const units = positive(description.match(/\b(\d+) (?:DWELLING )?UNITS\b(?! ADD)/)?.[1]);
  if (units) return units;
  if (/\b\d+ BUILDINGS\b/.test(description)) return undefined;
  return sumKnown(HOMES_BY_USE.map(([use, homes]) => (use.test(description) ? homes : undefined)));
}

/** "#401 20 SAGE MEADOWS LD NW" and "2934B 25 AV SW" stand on 20 Sage Meadows and 2934 25 Avenue. */
export const siteAddress = (address: string) =>
  address.replace(/^#\S+\s+/, "").replace(/^(\d+)[A-Z]\b/, "$1").replace(/\s+/g, " ").trim();

type Permit = {
  id: string;
  kind: ProjectKind;
  stage: Stage | null;
  isDevelopment: boolean;
  /** Too small to matter by itself. */
  isMinor?: boolean;
  applied: string;
  issued?: string;
  completed?: string;
  addresses: string[];
  homes?: number;
  floors?: number;
  cost: number;
  community?: string;
  lat: number;
  lon: number;
};

/** Lots in brand-new neighborhoods only have a number at first. They cannot be shown without a street. */
const addressesOf = (...lines: (string | undefined)[]) => [
  ...new Set(lines.flatMap((line) => line?.split(";") ?? []).map(siteAddress).filter((address) => /^\d+ \S/.test(address))),
];

function fromBuilding(row: BuildingRow): Permit | null {
  const kind = kindOfBuilding(row);
  const addresses = addressesOf(row.originaladdress, row.locationaddresses);
  if (!kind || !row.point || !row.applieddate || addresses.length === 0) return null;
  const isNew = kind === "new_building";
  return {
    id: row.permitnum,
    kind,
    stage: stageOfBuilding(row),
    isDevelopment: false,
    isMinor: isNew && !positive(row.housingunits) && Number(row.estprojectcost ?? 0) < REAL_BUILDING,
    applied: day(row.applieddate)!,
    issued: day(row.issueddate),
    completed: day(row.completeddate),
    addresses,
    homes: kind === "demolition" ? undefined : positive(row.housingunits),
    floors: isNew ? floorsIn(row.description ?? "") : undefined,
    cost: Number(row.estprojectcost ?? 0),
    community: row.communityname,
    lat: row.point.coordinates[1],
    lon: row.point.coordinates[0],
  };
}

function fromDevelopment(row: DevelopmentRow): Permit | null {
  const kind = kindOfDevelopment(row);
  const addresses = addressesOf(row.address, row.locationaddresses);
  if (!kind || !row.point || !row.applieddate || addresses.length === 0) return null;
  return {
    id: row.permitnum,
    kind,
    stage: stageOfDevelopment(row),
    isDevelopment: true,
    applied: day(row.applieddate)!,
    addresses,
    homes: kind === "new_building" ? homesInDevelopment(row.description) : undefined,
    cost: 0,
    community: row.communityname,
    lat: row.point.coordinates[1],
    lon: row.point.coordinates[0],
  };
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

const areaOf = (community?: string) =>
  // Land outside the named communities has a code: "13K", "RESIDUAL WARD 1".
  community && !/^(?:\d|residual)/i.test(community) ? community.split("/").map((name) => properCase(name)) : undefined;

/** A site is as far as its furthest building. */
const FURTHEST_FIRST: Stage[] = ["finished", "approved_to_build", "plans_approved", "proposed", "on_hold"];
const furthest = (stages: (Stage | null)[]) => FURTHEST_FIRST.find((stage) => stages.includes(stage))!;

function describe(permits: Permit[], developments: Permit[]): StoredProject {
  const [main] = permits.toSorted((a, b) => (b.homes ?? 0) - (a.homes ?? 0) || b.cost - a.cost);
  return {
    id: main.id,
    kind: main.kind,
    stage: furthest(permits.map((permit) => permit.stage)),
    address: properAddress(main.addresses[0]),
    district: "Calgary",
    floors: largest(permits.map((permit) => permit.floors)),
    homes: main.isDevelopment ? main.homes : sumKnown(permits.map((permit) => permit.homes)),
    filedOn: earliest([...permits, ...developments].map((permit) => permit.applied)),
    permittedOn: earliest(permits.map((permit) => permit.issued)),
    area: areaOf(main.community),
    ...roundedPoint(main.lat, main.lon),
  };
}

/** Everything filed for one site becomes one project. */
export function toProject(permits: Permit[]): StoredProject | null {
  if (permits.every((permit) => permit.isMinor)) return null;
  const buildings = permits.filter((permit) => !permit.isDevelopment && permit.stage);
  const developments = permits.filter((permit) => permit.isDevelopment && permit.stage);

  // Of a large site only the buildings still to come are described, not the ones people already live in.
  const unfinished = buildings.filter((permit) => permit.stage !== "finished");
  if (unfinished.length > 0) {
    const project = describe(unfinished, developments);
    const isStale = project.kind === "demolition" && project.filedOn! < monthsAgo(MONTHS_DEMOLITION_SHOWN);
    return isStale ? null : project;
  }

  // An approval that already led to a building permit is history. A newer one is the next project here.
  const waiting = developments.filter((development) =>
    buildings.every((building) => daysBetween(development.applied, building.applied) < -DAYS_BEFORE_APPROVAL),
  );
  if (waiting.length > 0) return describe(waiting, []);

  // Finished houses are left out, there are thousands of them.
  const finished = buildings.length > 0 && buildings[0].kind !== "demolition" ? describe(buildings, developments) : null;
  const lastCompleted = buildings.map((permit) => permit.completed ?? "").sort().at(-1) ?? "";
  const isRecent = lastCompleted >= monthsAgo(MONTHS_FINISHED_SHOWN);
  return finished && isRecent && !(finished.homes && finished.homes <= 2) ? finished : null;
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const [buildingRows, developmentRows] = await Promise.all([
    calgary.fetchAllRows<BuildingRow>(datasets.buildingPermits, {
      select: BUILDING_COLUMNS.join(","),
      where: `applieddate >= '${APPLIED_SINCE}' and (permittype in ('Single Construction Permit', 'Demolition') or (permittype like 'Commercial%' and (workclass in ('New', 'Addition') or permitclass like '%Conversion')) or permitclass like '1113%' or permitclass like '1114%')`,
    }),
    calgary.fetchAllRows<DevelopmentRow>(datasets.developmentPermits, {
      select: DEVELOPMENT_COLUMNS.join(","),
      where: `applieddate >= '${APPLIED_SINCE}' and category not like 'Sign%' and category not like 'Home Occupation%' and category not like 'Relaxation%'`,
    }),
  ]);

  const permits = [...buildingRows.map(fromBuilding), ...developmentRows.map(fromDevelopment)].filter(
    (permit) => permit !== null,
  );
  const keysOf = ({ kind, addresses, lat, lon }: Permit) =>
    // The same spot counts too, because a site often gets a new address on the way.
    [...addresses, `${lat.toFixed(5)} ${lon.toFixed(5)}`].map((key) => `${kind} ${key}`);
  return groupBySharedKeys(permits, keysOf)
    .map(toProject)
    .filter((project) => project !== null);
}
