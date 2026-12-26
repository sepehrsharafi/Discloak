import { request } from "../shared/request";
import { positive } from "../records";
import { parseCsv } from "../shared/csv";
import type { LatLon, ProjectKind, StoredProject } from "../types";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { isMinor, isProbablyDone, projectsIn, siteAddress } from "../united-states/permits";
import { toFiling } from "../united-states/sites";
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

export function readPermit(row: Row, spots: Map<string, LatLon>) {
  const kind = kindOf(row);
  const permittedOn = dayOf(row.ISSUEDATE);
  const homes = kind === "new_building" ? (positive(row.DWELLINGUNITS) ?? homesIn(row.FOLDERNAME)) : undefined;
  if (!permittedOn) return null;
  return toFiling({
    id: row.FOLDERNUMBER,
    kind,
    stage: isProbablyDone(permittedOn, homes) ? "finished" : "approved_to_build",
    // "973  OPAL DR 2 , SAN JOSE CA 95117"
    address: siteAddress(row.gx_location.replace(/ +\d+[A-Z]? *,.*$/, "")),
    spot: spots.get(row.ASSESSORS_PARCEL_NUMBER),
    district: "San Jose",
    lotId: row.ASSESSORS_PARCEL_NUMBER,
    floors: floorsIn(row.FOLDERNAME),
    homes,
    permittedOn,
  });
}

/** The address of the file changes, so the portal is asked for it. */
async function fetchTable() {
  const response = await request(PORTAL, { timeout: LONGEST_DOWNLOAD });
  const { result } = (await response.json()) as { result: { resources: { url: string; format: string }[] } };
  const file = result.resources.find(({ format }) => format === "CSV");
  if (!file) throw new Error("San Jose has no table of permits");
  return (await request(file.url, { timeout: LONGEST_DOWNLOAD })).text();
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = (parseCsv(await fetchTable()) as Row[]).filter(kindOf);
  const spots = await locateParcels(rows.map((row) => row.ASSESSORS_PARCEL_NUMBER));
  return projectsIn(sanJose, rows.flatMap((row) => readPermit(row, spots) ?? []));
}
