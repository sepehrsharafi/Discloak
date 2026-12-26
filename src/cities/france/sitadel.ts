import type { ProjectKind, Stage } from "../types";
import type { Commune } from "./communes";
import { parseCsv } from "../shared/csv";
import { download, downloadJson } from "./download";

const API = "https://data.statistiques.developpement-durable.gouv.fr/dido/api/v1/datafiles";

/** The three national lists of approved permits. */
const LISTS = {
  homes: "8b35affb-55fc-4c1f-915b-7750f974446a",
  premises: "f8f0700f-806c-40a7-83b1-f21cf507e7c4",
  demolitions: "1a9a2f0c-56fe-4e69-84a7-fbbda2121f02",
};
type List = keyof typeof LISTS;

/** The same lists as tables for people to read, on the state's data portal. */
const PORTAL = "https://explore.data.gouv.fr/fr/datasets/689c42fa521ccf80ce954f83/";
const TABLES: Record<List, string> = {
  homes: "65a9e264-7a20-46a9-9d98-66becb817bc3",
  premises: "8f23d65f-7142-4ac5-94c1-077b028255bf",
  demolitions: "8f73cf2d-7bc4-4b5a-b912-718d6991f0a0",
};
/** The tables follow the lists some weeks later. */
const TABLE_DELAY = 100 * 24 * 60 * 60 * 1000;

const PLACE = [
  "DATE_REELLE_AUTORISATION", "DR_DEPOT", "ADR_NUM_TER", "ADR_LIBVOIE_TER", "ADR_CODPOST_TER",
  "SEC_CADASTRE1", "NUM_CADASTRE1",
] as const;
const WORK = [
  "NUM_DAU", "TYPE_DAU", "ETAT_DAU", "DATE_REELLE_DOC", "DATE_REELLE_DAACT", "NATURE_PROJET_COMPLETEE", "NB_NIV_MAX",
  "SURF_HAB_CREEE", "SURF_HAB_ISSUE_TRANSFO", "SURF_HAB_TRANSFORMEE", "SURF_LOC_CREEE",
] as const;
/** Kinds of business space. Together they are all space that is not for homes. */
const BUSINESS = ["AGR", "COM", "PUB", "BUR", "IND", "ENT"] as const;

/** The columns with the names of applicants are never asked for. */
const COLUMNS: Record<List, readonly string[]> = {
  homes: [...PLACE, ...WORK, "NB_LGT_TOT_CREES"],
  premises: [...PLACE, ...WORK, ...BUSINESS.flatMap((use) => [`SURF_${use}_ISSUE_TRANSFO`, `SURF_${use}_TRANSFORMEE`])],
  demolitions: [...PLACE, "NUM_PD", "ETAT_PD"],
};

/**
 * What kind of applicant it is. The register names companies and public bodies
 * only, but some of its companies are just a few people who own something together.
 */
const APPLICANT_KIND = "CJ_DEM";
const isByPeople = (row: Row) => /^(?:1|21)/.test(row[APPLICANT_KIND] ?? "");

/** Smaller works than these are sheds, kiosks and small extensions. In square meters. */
const SMALLEST_BUILDING = 100;
const SMALLEST_HOUSE = 50;
/** From here on, a change of use or an extension is a big one. */
const BIG_CHANGE = 500;
const MANY_HOMES = 5;

type Row = Partial<Record<string, string>>;

/** One permit, put together from the lists it appears in. */
export type Permit = {
  /** "PC07511922V0051": the kind of permit and its number. */
  id: string;
  status: string;
  filedOn?: string;
  permittedOn?: string;
  startedOn?: string;
  finishedOn?: string;
  /** Whether the ministry counts it as a wholly new building. */
  isNew: boolean;
  /** Set when the public record shows the names of people. */
  isByPeople?: boolean;
  floors?: number;
  homes?: number;
  /** Square meters of new floor space. */
  created: number;
  /** Square meters that get another use. */
  changed: number;
  houseNumber: string;
  street: string;
  postcode: string;
  section: string;
  lot: string;
};

/**
 * A new edition is announced some days before it opens. Until then the lists
 * only answer when asked for the edition before.
 */
async function publishedEdition(list: List) {
  const { millesime, date_diffusion } = await downloadJson<{ millesime: string; date_diffusion: string }>(
    `${API}/${LISTS[list]}`,
  );
  return Date.parse(date_diffusion) <= Date.now() ? millesime : monthBefore(millesime);
}

/** "2026-01" becomes "2025-12". */
export function monthBefore(month: string) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 2, 1)).toISOString().slice(0, 7);
}

async function downloadList(list: List, commune: Commune, filedSince: number) {
  const query = new URLSearchParams({
    millesime: await publishedEdition(list),
    withColumnName: "true",
    withColumnDescription: "false",
    withColumnUnit: "false",
    columns: [...COLUMNS[list], APPLICANT_KIND].join(","),
    COMM: `eq:${commune.code}`,
    AN_DEPOT: `gte:${filedSince}`,
  });
  return parseCsv(await (await download(`${API}/${LISTS[list]}/csv?${query}`)).text(), ";");
}

/** Seven homes on one floor is a floor count nobody filled in properly. */
export const likelyFloors = (floors: number | undefined, homes = 0) =>
  floors && floors <= 60 && !(floors === 1 && homes >= MANY_HOMES) ? floors : undefined;

const amount = (value?: string) => Number(value) || 0;
const positive = (value?: string) => (amount(value) > 0 ? Math.round(amount(value)) : undefined);

/** Space that comes out of the works with another use than it had. */
export const changedSpace = (row: Row) =>
  ["HAB", ...BUSINESS].reduce(
    (sum, use) => sum + Math.max(0, amount(row[`SURF_${use}_ISSUE_TRANSFO`]) - amount(row[`SURF_${use}_TRANSFORMEE`])),
    0,
  );

/** Leaves out typing errors such as the year 1123, days that do not exist and days still to come. */
export function realDay(day: string | undefined, now = Date.now()) {
  const time = Date.parse(day ?? "");
  const exists = !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === day;
  return exists && day >= "2000" && time <= now ? day : undefined;
}

const placeOf = (row: Row) => ({
  // The first of January stands for "sometime that year".
  filedOn: row.DR_DEPOT?.endsWith("-01-01") ? undefined : realDay(row.DR_DEPOT),
  permittedOn: realDay(row.DATE_REELLE_AUTORISATION),
  houseNumber: row.ADR_NUM_TER ?? "",
  isByPeople: isByPeople(row),
  street: row.ADR_LIBVOIE_TER ?? "",
  postcode: row.ADR_CODPOST_TER ?? "",
  section: row.SEC_CADASTRE1 ?? "",
  lot: row.NUM_CADASTRE1 ?? "",
});

const fromWork = (row: Row): Permit => ({
  id: `${row.TYPE_DAU}${row.NUM_DAU}`,
  status: row.ETAT_DAU ?? "",
  startedOn: realDay(row.DATE_REELLE_DOC),
  finishedOn: realDay(row.DATE_REELLE_DAACT),
  isNew: row.NATURE_PROJET_COMPLETEE === "1",
  floors: positive(row.NB_NIV_MAX),
  homes: positive(row.NB_LGT_TOT_CREES),
  created: amount(row.SURF_HAB_CREEE) + amount(row.SURF_LOC_CREEE),
  changed: changedSpace(row),
  ...placeOf(row),
});

const fromDemolition = (row: Row): Permit => ({
  id: `PD${row.NUM_PD}`,
  status: row.ETAT_PD ?? "",
  isNew: false,
  created: 0,
  changed: 0,
  ...placeOf(row),
});

/** A building with homes and shops is in two lists. What each of them knows is kept. */
export const mergePermits = (known: Permit, other: Permit): Permit => ({
  ...known,
  floors: known.floors ?? other.floors,
  homes: known.homes ?? other.homes,
  created: Math.max(known.created, other.created),
  changed: Math.max(known.changed, other.changed),
});

/** Every approved permit of a city, by number. */
export async function downloadPermits(commune: Commune, filedSince: number) {
  const [homes, premises, demolitions] = await Promise.all(
    (["homes", "premises", "demolitions"] as const).map((list) => downloadList(list, commune, filedSince)),
  );
  const permits = new Map<string, Permit>();
  for (const permit of [...homes, ...premises].map(fromWork).concat(demolitions.map(fromDemolition))) {
    const known = permits.get(permit.id);
    permits.set(permit.id, known ? mergePermits(known, permit) : permit);
  }
  return permits;
}

const YEAR = 365 * 24 * 60 * 60 * 1000;
/** A permit lapses after three years without a start. It can be extended twice, by a year. */
const LAPSES = 3 * YEAR;
const LAPSES_EXTENDED = 5 * YEAR;
/** With this many homes it is a house. Three out of four are finished within three years. */
const HOUSE = 2;
const WORKS_TAKE = 3 * YEAR;

type Dates = Pick<Permit, "id" | "filedOn" | "permittedOn" | "startedOn" | "homes"> & { isNew?: boolean };

/**
 * Whether an approval still says something about today. Many builders never
 * report the end of their works, so an old permit is over: it lapsed, or the
 * building stands. Unless the works were reported to begin not long ago.
 */
export function isCurrent({ id, filedOn, permittedOn, startedOn, isNew, homes = Infinity }: Dates, now = Date.now()) {
  const isOlderThan = (day: string | undefined, time: number) => now - Date.parse(day ?? "") > time;
  if (startedOn && !isOlderThan(startedOn, WORKS_TAKE)) return true;
  const isShort = id.startsWith("PD") || (isNew && homes <= HOUSE);
  return !isOlderThan(permittedOn ?? filedOn, isShort ? LAPSES : LAPSES_EXTENDED);
}

/** The stage of an approved permit, or null when it was canceled, has lapsed or was finished long ago. */
export function stageOf(permit: Dates & Pick<Permit, "status" | "finishedOn">, now = Date.now()): Stage | null {
  const { status, finishedOn } = permit;
  if (status === "4") return null;
  if (status !== "6") return isCurrent(permit, now) ? "approved_to_build" : null;
  return finishedOn && now - Date.parse(finishedOn) <= YEAR ? "finished" : null;
}

type Size = Pick<Permit, "homes" | "created" | "changed">;

export const isWholeBuilding = ({ homes, created }: Size) => created >= (homes ? SMALLEST_HOUSE : SMALLEST_BUILDING);

export const isBigConversion = ({ homes = 0, created, changed }: Size) =>
  homes >= MANY_HOMES || created >= BIG_CHANGE || changed >= BIG_CHANGE;

export function kindOf(permit: Permit): ProjectKind | null {
  if (permit.id.startsWith("PD")) return "demolition";
  if (permit.isNew) return permit.id.startsWith("PC") && isWholeBuilding(permit) ? "new_building" : null;
  return isBigConversion(permit) ? "conversion" : null;
}

/**
 * Public link to the record. Permits that are too new for the tables link to
 * the raw list, limited to columns without applicants. The month before this
 * one is always open there, see `publishedEdition`.
 */
export function permitUrl(id: string, kind: ProjectKind, hasHomes: boolean, permittedOn?: string, now = Date.now()) {
  const list = kind === "demolition" ? "demolitions" : hasHomes ? "homes" : "premises";
  const column = list === "demolitions" ? "NUM_PD" : "NUM_DAU";
  const number = id.slice(2);
  if (!permittedOn || now - Date.parse(permittedOn) > TABLE_DELAY) {
    return `${PORTAL}?${column}__exact=${number}#/resources/${TABLES[list]}`;
  }
  const query = new URLSearchParams({
    millesime: monthBefore(new Date(now).toISOString().slice(0, 7)),
    pageSize: "10",
    [column]: `eq:${number}`,
    columns: COLUMNS[list].join(","),
  });
  return `${API}/${LISTS[list]}/rows?${query}`;
}
