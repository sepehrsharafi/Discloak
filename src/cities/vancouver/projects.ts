import { floorsIn, homesIn, withDigits } from "../canada-west/descriptions";
import { day, earliest, groupBySharedKeys, largest, monthsAgo, positive, roundedPoint, sumKnown } from "../records";
import type { LatLon, ProjectKind, StoredProject } from "../types";
import { baseAddress, vancouverAddress } from "./addresses";
import { datasets, fetchExport, quoted, recordsUrl } from "./open-data";

const NEW_BUILDING = "New Building";
const DEMOLITION = "Demolition / Deconstruction";
const ALTERATION = "Addition / Alteration";

/**
 * The city publishes the day a permit was issued and never says when the work
 * is done. So a project is shown for about as long as its kind takes to build.
 */
const MONTHS_SHOWN = { largeBuilding: 48, house: 24, conversion: 24, demolition: 12 };

/** Smaller alterations are fit-outs, repairs and house extensions. */
const MAJOR_EXTENSION = 2_000_000;
const MAJOR_CONVERSION = 500_000;

type PermitRow = {
  permitnumber: string;
  permitnumbercreateddate: string | null;
  issuedate: string;
  projectvalue: number | null;
  typeofwork: string;
  address: string | null;
  projectdescription: string | null;
  /** Only filled in for small, common work such as houses. */
  permitcategory: string | null;
  specificusecategory: string[] | null;
  geolocalarea: string | null;
  geo_point_2d: LatLon | null;
};

const COLUMNS: (keyof PermitRow)[] = [
  "permitnumber", "permitnumbercreateddate", "issuedate", "projectvalue", "typeofwork", "address",
  "projectdescription", "permitcategory", "specificusecategory", "geolocalarea", "geo_point_2d",
];

/** The descriptions name engineers and owners, so the public link leaves them out. */
const LINKED_COLUMNS = [
  "permitnumber", "permitnumbercreateddate", "issuedate", "projectvalue", "typeofwork", "address",
  "specificusecategory", "geolocalarea",
];

/** Public link to the raw record, limited to columns without people's names. */
export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  recordsUrl(datasets.permits, {
    select: LINKED_COLUMNS.join(","),
    where: `permitnumber=${quoted(id)}`,
    limit: "1",
  });

/** Descriptions begin with a team and the type of work: "Low Density Housing - New Building - To construct ...". */
export const scopeOf = (row: Pick<PermitRow, "projectdescription" | "typeofwork">) => {
  const description = (row.projectdescription ?? "").replace(/\s+/g, " ").trim();
  const start = description.indexOf(` - ${row.typeofwork} - `);
  return start < 0 ? description : description.slice(start + row.typeofwork.length + 6);
};

const WITHDRAWN = /\bwithdraw(?:n|al)?\b|\bcancel(?:led)?\b/i;
const NOT_A_BUILDING =
  /\b(?:interior|exterior) (?:and \w+ )?alterations?\b|\bretaining walls?\b|\bground improvement\b|\bpresentation cent(?:re|er)\b|\btenant improvements?\b|^\W*(?:detached )?garage\b/i;
const FILED_AS_ALTERATION = /^\W*to construct(?:ion)? an? (?:new )?[\w½ -]{0,20}stor(?:e?y|ies)\b[\w -]{0,60}\b(?:building|dwelling|townhouse)/i;
const NEW_HOMES = /\bconver(?:t|sion)\b.{0,140}\b(?:multiple conversion dwelling|(?:dwelling|residential|rental|housing) units|hotel|apartments?)\b/i;
const EXTENSION = /\badditions? (?:of|to|on|above)\b|\bstorey addition\b|\bconstruct an? .{0,40}\baddition\b/i;
const WHOLE_BUILDING_USE = /\bchange (?:of|the) (?:major occupancy|use)\b.{0,200}\bbuilding\b/i;
const FIT_OUT = /\btenan(?:t|cy)\b|\bfit[ -]?(?:out|up)\b|^\W*(?:unit )?#\w+|\binterior alterations (?:only|to (?:level|the \w+ floor))/i;

export function kindOf(
  row: Pick<PermitRow, "typeofwork" | "projectdescription" | "projectvalue" | "permitcategory">,
): ProjectKind | null {
  const scope = scopeOf(row);
  const value = row.projectvalue ?? 0;
  // Withdrawals are noted at the start. Further on it is about an engineer or an older revision.
  if (WITHDRAWN.test(scope.slice(0, 120))) return null;
  if (row.typeofwork === DEMOLITION) return "demolition";
  if (row.typeofwork === NEW_BUILDING) return NOT_A_BUILDING.test(scope.slice(0, 160)) ? null : "new_building";
  if (row.typeofwork !== ALTERATION || row.permitcategory) return null;
  if (FILED_AS_ALTERATION.test(scope)) return "new_building";
  if (FIT_OUT.test(scope)) return null;
  if (NEW_HOMES.test(scope) && value >= MAJOR_CONVERSION) return "conversion";
  const major = EXTENSION.test(scope) || WHOLE_BUILDING_USE.test(scope);
  return major && value >= MAJOR_EXTENSION ? "conversion" : null;
}

const HOMES_BY_USE: Record<string, number> = {
  "Laneway House": 1,
  "Single Detached House": 1,
  "Infill Single Detached House": 1,
  "Single Detached House w/Sec Suite": 2,
  Duplex: 2,
  "Infill Duplex": 2,
  "Infill Two-Family Dwelling": 2,
};

const ADDRESS_LIST = /\baddress information\b/i;
/** Many permits end with a line per home: "#2-1718 Island Av - One Dwelling Unit". */
const LISTED_HOME = /((?:#\s?\w+\s*-\s*)?\d+\w?(?: [\w.]+){1,5}?)\s*[-–]\s*one (?:family )?dwelling\b/gi;

export function listedHomes(description: string) {
  const start = description.search(ADDRESS_LIST);
  if (start < 0) return [];
  return [...description.slice(start).matchAll(LISTED_HOME)].map((match) => match[1].replace(/\s/g, "").toUpperCase());
}

/** "a three-storey two-unit front building and a two-storey one-unit rear building" is three homes on one site. */
export function homesFrontAndRear(description: string) {
  const text = withDigits(description);
  const [front, rear] = ["front", "rear"].map((side) =>
    Number(text.match(new RegExp(`\\b(\\d+)[\\s-]+(?:dwelling )?units? ${side}\\b(?: \\(\\w+\\))? building\\b`, "i"))?.[1]),
  );
  return front > 0 && rear > 0 ? front + rear : undefined;
}

type HomesRow = Pick<PermitRow, "specificusecategory" | "projectdescription" | "typeofwork">;

/** Homes in a house, from its category. Undefined for anything larger. */
export function homesInHouse(row: HomesRow) {
  const uses = row.specificusecategory ?? [];
  // More than one use means extra units that the category does not count.
  if (uses.length === 1 && HOMES_BY_USE[uses[0]]) return HOMES_BY_USE[uses[0]];
  if (uses.length === 0 || uses.some((use) => use !== "Duplex w/Secondary Suite" && use !== "Secondary Suite")) return undefined;
  const suites = Number(withDigits(scopeOf(row)).match(/\(?(\d)\)? secondary suite/i)?.[1]);
  return suites > 0 ? 2 + suites : undefined;
}

type Permit = PermitRow & { kind: ProjectKind; address: string };

const isHouse = (permit: Permit) => permit.permitcategory?.startsWith("New Build") ?? false;

function monthsShown(permits: Permit[]) {
  const [{ kind }] = permits;
  if (kind !== "new_building") return MONTHS_SHOWN[kind];
  return permits.every(isHouse) ? MONTHS_SHOWN.house : MONTHS_SHOWN.largeBuilding;
}

/** Permits for one site name each other, or have the same address. */
const siteKeys = (permit: Permit) => [
  `${permit.kind} ${baseAddress(permit.address)}`,
  ...[permit.permitnumber, ...(permit.projectdescription?.match(/\b(?:BP|DB)-\d{4}-\d{5}\b/g) ?? [])].map(
    (number) => `${permit.kind} ${number}`,
  ),
];

function homesOnSite(main: Permit, others: Permit[]) {
  const permits = [main, ...others];
  const houses = permits.map(homesInHouse);
  if (!houses.includes(undefined)) return sumKnown(houses);

  const described = largest(permits.map((permit) => homesFrontAndRear(scopeOf(permit))));
  if (described) return described;

  const listed = permits.map((permit) => listedHomes(permit.projectdescription ?? ""));
  if (listed.every((homes) => homes.length > 0)) return new Set(listed.flat()).size;

  const [mainHomes, ...otherHomes] = permits.map(
    (permit) => homesInHouse(permit) ?? homesIn(scopeOf(permit).split(ADDRESS_LIST)[0]),
  );
  // The value of a large site is entered once, on the permit that describes all of it.
  if (others.length > 0 && others.every((permit) => !permit.projectvalue)) {
    return mainHomes && mainHomes >= (sumKnown(otherHomes) ?? 0) ? mainHomes : undefined;
  }
  return mainHomes && !otherHomes.includes(undefined) ? sumKnown([mainHomes, ...otherHomes]) : undefined;
}

/** The tallest building on the site. Building rules quoted for a house mention other heights. */
const floorsOnSite = (permits: Permit[]) =>
  largest(
    permits.map((permit) => {
      const floors = floorsIn(scopeOf(permit));
      return isHouse(permit) && floors && floors > 3 ? undefined : floors;
    }),
  );

function toProject(permits: Permit[]): StoredProject | null {
  const latest = permits.map((permit) => permit.issuedate).sort().at(-1)!;
  if (latest < monthsAgo(monthsShown(permits))) return null;

  const [main, ...others] = permits.toSorted((a, b) => (b.projectvalue ?? 0) - (a.projectvalue ?? 0));
  // One permit in a hundred has no location. Another one for the same site may have it.
  const location = main.geo_point_2d ?? others.find((permit) => permit.geo_point_2d)?.geo_point_2d;
  if (!location) return null;

  const isNew = main.kind === "new_building";
  const floors = isNew ? floorsOnSite(permits) : undefined;
  const homes = isNew ? positive(homesOnSite(main, others)) : undefined;
  // Fewer homes than floors means the text only counted those on one floor.
  const homesFit = !homes || !floors || floors < 4 || homes >= floors;
  return {
    id: main.permitnumber,
    kind: main.kind,
    stage: "approved_to_build",
    address: vancouverAddress(main.address),
    district: "Vancouver",
    floors,
    homes: homesFit ? homes : undefined,
    filedOn: earliest(permits.map((permit) => day(permit.permitnumbercreateddate))),
    permittedOn: earliest(permits.map((permit) => day(permit.issuedate))),
    area: main.geolocalarea ? [main.geolocalarea] : undefined,
    ...roundedPoint(location.lat, location.lon),
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await fetchExport<PermitRow>(datasets.permits, {
    select: COLUMNS.join(","),
    where: `issuedate >= date'${monthsAgo(MONTHS_SHOWN.largeBuilding)}' and address is not null and (typeofwork in (${quoted(NEW_BUILDING)}, ${quoted(DEMOLITION)}) or (typeofwork = ${quoted(ALTERATION)} and permitcategory is null and projectvalue >= ${MAJOR_CONVERSION}))`,
  });

  const permits = rows.flatMap((row): Permit[] => {
    const kind = kindOf(row);
    return kind && row.address ? [{ ...row, kind, address: row.address }] : [];
  });

  return groupBySharedKeys(permits, siteKeys)
    .map(toProject)
    .filter((project) => project !== null);
}
