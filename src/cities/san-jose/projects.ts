import { request } from "../canada-east/request";
import { positive } from "../records";
import { readCsv } from "../san-diego/csv";
import type { LatLon, ProjectKind, StoredProject } from "../types";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { isMinor, isProbablyDone, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { sanJose } from ".";
import { locateParcels } from "./parcels";

/** Every permit that has not been finished. */
const DATASET = "https://data.sanjoseca.gov/dataset/active-building-permits";
const PORTAL = "https://data.sanjoseca.gov/api/3/action/package_show?id=active-building-permits";
const LONGEST_DOWNLOAD = 60_000;

/** The table also names owners, applicants and contractors. They are never read. */
export type Row = Record<
  | "gx_location" | "ASSESSORS_PARCEL_NUMBER" | "FOLDERNUMBER" | "FOLDERDESC" | "FOLDERNAME" | "SUBTYPEDESCRIPTION" | "WORKDESCRIPTION"
  | "PERMITAPPROVALS" | "ISSUEDATE" | "DWELLINGUNITS",
  string
>;

/** The city has no page for a single permit that can be linked to. */
export const projectSourceUrl = () => DATASET;

/** "3/20/2025 12:00:00 AM" */
export function dayOf(date: string) {
  const [, month, day, year] = date.match(/^(\d+)\/(\d+)\/(\d{4})/) ?? [];
  return year && `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** Homes made out of a garage, or added to a house, change nothing on the street. */
const IN_AN_OLD_BUILDING = /\b(?:conver\w*|attached ADU|JADU|legali[sz]\w*|interior|existing)\b/i;

export function kindOf(row: Pick<Row, "WORKDESCRIPTION" | "SUBTYPEDESCRIPTION" | "FOLDERNAME">): ProjectKind | null {
  if (row.WORKDESCRIPTION === "Demolition") return /interior|partial|garage|shed|pool/i.test(row.FOLDERNAME) ? null : "demolition";
  if (row.WORKDESCRIPTION !== "New Construction" || /public parking garage/i.test(row.SUBTYPEDESCRIPTION)) return null;
  if (/^ADU/.test(row.SUBTYPEDESCRIPTION)) return IN_AN_OLD_BUILDING.test(row.FOLDERNAME.replace(/\bdetached\b/gi, "")) ? null : "new_building";
  return isMinor(row.FOLDERNAME.replace(/^.*?\(BEPM[^)]*\)/, "")) ? null : "new_building";
}

export function toFiling(row: Row, spots: Map<string, LatLon>): Filing | null {
  const kind = kindOf(row);
  const permittedOn = dayOf(row.ISSUEDATE);
  // "973  OPAL DR 2 , SAN JOSE CA 95117"
  const address = siteAddress(row.gx_location.replace(/ +\d+[A-Z]? *,.*$/, ""));
  const spot = spots.get(row.ASSESSORS_PARCEL_NUMBER);
  if (!kind || !permittedOn || !address || !spot) return null;
  const isNew = kind === "new_building";
  const homes = isNew ? (positive(row.DWELLINGUNITS) ?? homesIn(row.FOLDERNAME)) : undefined;
  return {
    keys: [address],
    project: {
      id: row.FOLDERNUMBER,
      kind,
      stage: isProbablyDone(permittedOn, homes) ? "finished" : "approved_to_build",
      address,
      district: "San Jose",
      lotId: row.ASSESSORS_PARCEL_NUMBER,
      floors: isNew ? floorsIn(row.FOLDERNAME) : undefined,
      homes,
      permittedOn,
      ...spot,
    },
  };
}

/** The address of the file changes, so the portal is asked for it. */
async function fetchTable() {
  const response = await request(PORTAL, { timeout: LONGEST_DOWNLOAD });
  const { result } = (await response.json()) as { result: { resources: { url: string; format: string }[] } };
  const file = result.resources.find(({ format }) => format === "CSV");
  if (!file) throw new Error("San Jose has no table of permits");
  return (await request(file.url, { timeout: LONGEST_DOWNLOAD })).text();
}

async function* oneChunk(text: string) {
  yield text;
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows: Row[] = [];
  for await (const row of readCsv(oneChunk(await fetchTable()))) if (kindOf(row as Row)) rows.push(row as Row);
  const spots = await locateParcels(rows.map((row) => row.ASSESSORS_PARCEL_NUMBER));
  return projectsIn(sanJose, rows.flatMap((row) => toFiling(row, spots) ?? []));
}
