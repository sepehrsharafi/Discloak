import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { day, largest, monthsAgo, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { addressFromLine } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { readCsv } from "./csv";

/** Every permit that is still open. A quarter of a gigabyte, because the city offers no smaller selection. */
const OPEN_PERMITS = "https://seshat.datasd.org/development_permits/approvals_active_datasd.csv";
const LONGEST_DOWNLOAD = 30 * 60_000;

const CREATED_SINCE = "2021-07-01";
/** Applications stay open in the records long after anyone worked on them. */
const MONTHS_PROPOSED_SHOWN = 36;
const MAJOR_CONVERSION_HOMES = 5;

/** The table also names permit holders. They are never read. */
export type Row = Record<
  | "APPROVAL_ID" | "APPROVAL_TYPE" | "APPROVAL_STATUS" | "APPROVAL_SCOPE" | "APPROVAL_CREATE_DATE" | "APPROVAL_ISSUE_DATE"
  | "APPROVAL_STORIES" | "APPROVAL_ADU_TOTAL" | "PROJECT_TITLE" | "JOB_BC_CODE_DESCRIPTION" | "GIS_ADDRESS" | "GIS_LATITUDE" | "GIS_LONGITUDE",
  string
>;

/** Only permits from the city's older system have a page of their own. The others are published as one long table. */
export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  /^\d+$/.test(id)
    ? `https://opendsd.sandiego.gov/Web/Approvals/Details/${id}`
    : "https://data.sandiego.gov/datasets/development-permits/";

export function stageOf(
  row: Pick<Row, "APPROVAL_STATUS" | "APPROVAL_ISSUE_DATE" | "APPROVAL_CREATE_DATE">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const status = row.APPROVAL_STATUS;
  if (/cancel|withdrawn|expired|denied|void/i.test(status)) return null;
  if (/closed|complete|finaled/i.test(status)) return "finished";
  if (row.APPROVAL_ISSUE_DATE || /^(?:issued|inspect)/i.test(status)) return "approved_to_build";
  if (row.APPROVAL_CREATE_DATE < tooOld) return null;
  return /^(?:approved|ready|pending invoice)/i.test(status) ? "plans_approved" : "proposed";
}

const HOUSE = /^(?:One Family|Two family|Three or Four|Five or More)/i;
const OTHER_BUILDING =
  /^(?:Industrial|Store|Office|School|Church|Hospital|Motels|Single Room|Amusement|Service Station|Parking Garage|Other Non-Housekeeping)/i;
const EXTRA_HOME = /Companion Unit/;
/** Work that is filed under the building it belongs to. */
const NOT_A_BUILDING =
  /\b(?:wireless|antennas?|solar|photovoltaic|repairs?|remodel|tenant improvement|re-?roof|retaining walls? only|electrical service|stairs?|signs?|sewer|generator|racks?|reconfigure|battery|chargers?|fire alarm|canopy|canopies|pool|trash enclosure)\b/i;
const NEW = /\bnew\b|\(n\)|\bconstruct|\bproposed\b|\bshell\b|\bfoundation\b|\bstor(?:y|ies)\b/i;
const WHOLE = /\b(?:dwellings?|family|[SMA]DU'?s?|units?|homes?|stor(?:y|ies)|apartments?|residence|hotel|office|warehouse|shell|building)\b/i;
/** For the many permits that leave out the kind of building. */
const CLEARLY_NEW =
  /\b(?:new|\(n\)|construct\w*|proposed|permit for)(?=\W).{0,60}?\b(?:buildings?|dwellings?|SDU'?s?|MDU'?s?|units?|homes|apartments?|hotel|duplex|triplex|\d+[ -]?plex)\b|^\W*\d+-stor(?:y|ies) .{0,30}\bbuilding\b/i;
const OLD = /\b(?:tenant improvement|interior|wireless|telecom|cell site|repairs?|replace\w*|remodel|re-?roof|upgrades?|charg\w+|trash|retaining|manufactured home|addition|existing (?:building|structure|commercial|office|restaurant))\b/i;
const IN_AN_OLD_BUILDING = /\b(?:conver(?:t|sion)\w*|JADU|attached|existing garage|legali[sz]\w+|within|interior)\b/i;

export function kindOf(row: Pick<Row, "APPROVAL_TYPE" | "JOB_BC_CODE_DESCRIPTION" | "APPROVAL_SCOPE" | "APPROVAL_ADU_TOTAL">): ProjectKind | null {
  const { JOB_BC_CODE_DESCRIPTION: use, APPROVAL_SCOPE: scope } = row;
  if (/demolition/i.test(row.APPROVAL_TYPE)) return /wireless|interior|garage|\bshed\b|partial/i.test(scope) && !/dwelling|residence|building/i.test(scope) ? null : "demolition";
  if (/^Non Res Conver/i.test(use)) return "conversion";
  if (/Increase DU/i.test(use)) return Math.max(Number(row.APPROVAL_ADU_TOTAL), homesIn(scope) ?? 0) >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
  // A small home of its own behind a house. One made out of a garage changes nothing on the street.
  if (EXTRA_HOME.test(use)) return /\bdetached\b/i.test(scope) && NEW.test(scope) && !IN_AN_OLD_BUILDING.test(scope) ? "new_building" : null;
  if (!use) return CLEARLY_NEW.test(scope) && !OLD.test(scope) && !IN_AN_OLD_BUILDING.test(scope) ? "new_building" : null;
  if (HOUSE.test(use)) return NOT_A_BUILDING.test(scope) && !(NEW.test(scope) && WHOLE.test(scope)) ? null : "new_building";
  return OTHER_BUILDING.test(use) && NEW.test(scope) && WHOLE.test(scope) && !/wireless|antenna|tenant improvement/i.test(scope) ? "new_building" : null;
}

/** The kind of house says it where the text does not. */
export function homesOf({ JOB_BC_CODE_DESCRIPTION: use, APPROVAL_SCOPE: scope }: Pick<Row, "JOB_BC_CODE_DESCRIPTION" | "APPROVAL_SCOPE">) {
  if (OTHER_BUILDING.test(use)) return undefined;
  // Codes of the building law look like numbers of homes.
  const described = homesIn(scope.replace(/\bBC(?: ?CODE)?:? ?\d+/gi, " "));
  if (described) return described;
  if (/^One Family/i.test(use)) return 1;
  return /^Two family/i.test(use) ? 2 : undefined;
}

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = addressFromLine(row.GIS_ADDRESS.split(",")[0].replace(/\[.*|\(SB\) ?/gi, ""));
  const [lat, lon] = [Number(row.GIS_LATITUDE), Number(row.GIS_LONGITUDE)];
  if (!kind || !stage || !address || !lat || !lon || /^test\b/i.test(row.PROJECT_TITLE)) return null;
  const isDemolition = kind === "demolition";
  return {
    keys: [address],
    project: {
      id: row.APPROVAL_ID,
      kind,
      stage,
      address,
      district: "San Diego",
      floors: isDemolition ? undefined : largest([positive(row.APPROVAL_STORIES), floorsIn(row.APPROVAL_SCOPE)]),
      homes: isDemolition ? undefined : homesOf(row),
      filedOn: day(row.APPROVAL_CREATE_DATE),
      permittedOn: day(row.APPROVAL_ISSUE_DATE),
      ...roundedPoint(lat, lon),
    },
  };
}

const PERMIT_FOR_A_BUILDING = /^(?:Combination )?Building Permit$|Demolition/;

/** Only what may become a project is kept from the long table. */
export async function readPermits(chunks: AsyncIterable<string>): Promise<StoredProject[]> {
  const filings: Filing[] = [];
  for await (const row of readCsv(chunks)) {
    if (!PERMIT_FOR_A_BUILDING.test(row.APPROVAL_TYPE) || row.APPROVAL_CREATE_DATE < CREATED_SINCE) continue;
    const filing = toFiling(row as Row);
    if (filing) filings.push(filing);
  }
  return onePerSite(filings);
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const response = await fetch(OPEN_PERMITS, {
    headers: { "User-Agent": "city-data-sync/1.0" },
    signal: AbortSignal.timeout(LONGEST_DOWNLOAD),
  });
  if (!response.ok || !response.body) throw new Error(`San Diego answered ${response.status}`);
  return readPermits(Readable.fromWeb(response.body as ReadableStream).setEncoding("utf8"));
}
