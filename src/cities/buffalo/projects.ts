import { openDataPortal } from "../shared/socrata";
import { day, MONTHS_READ, monthsAgo, positive } from "../records";
import type { ProjectKind, StoredProject } from "../types";
import { addressLayers } from "../united-states/address-layers";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { isNewBuilding, isProbablyDone, isWholeDemolition, projectsIn, siteAddress } from "../united-states/permits";
import { toFiling } from "../united-states/sites";
import { withWholeStreets } from "../united-states/whole-streets";
import { buffalo } from ".";

const portal = openDataPortal("data.buffalony.gov");
const PERMITS = "9p2d-f3yt";
const MAJOR_CONVERSION_HOMES = 5;

/** The table also names applicants, and people in its descriptions. */
const LINKED_COLUMNS = ["apno", "aptype", "issued", "stname", "zip", "units_added", "units_lost"] as const;
const COLUMNS = [...LINKED_COLUMNS, "descofwork", "neighborhood", "latitude", "longitude"] as const;

type Row = Partial<Record<(typeof COLUMNS)[number], string>> & { apno: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  portal.recordPage(PERMITS, LINKED_COLUMNS, { column: "apno", value: id });

/** Descriptions are pieces of a web page, with remarks between stars. */
export const plainWork = (html = "") =>
  html
    .replace(/<[^>]*>|&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\*{3}.*?\*{3}/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function kindOf(row: Pick<Row, "aptype" | "descofwork" | "units_added">): ProjectKind | null {
  const work = plainWork(row.descofwork);
  if (row.aptype === "DEMOLITION") return isWholeDemolition(work) ? "demolition" : null;
  if (isNewBuilding(work)) return "new_building";
  return Number(row.units_added) >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
}

export function readPermit(row: Row) {
  const kind = kindOf(row);
  const permittedOn = day(row.issued);
  const work = plainWork(row.descofwork);
  const homes = kind === "demolition" ? undefined : (positive(row.units_added) ?? homesIn(work));
  if (!permittedOn) return null;
  return toFiling({
    id: row.apno,
    kind,
    stage: isProbablyDone(permittedOn, homes) ? "finished" : "approved_to_build",
    // The city leaves out whether it is a street or an avenue.
    address: siteAddress(row.stname),
    spot: { lat: Number(row.latitude), lon: Number(row.longitude) },
    district: "Buffalo",
    floors: kind === "new_building" ? floorsIn(work) : undefined,
    homes,
    permittedOn,
    neighborhood: row.neighborhood,
  });
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await portal.fetchAllRows<Row>(PERMITS, {
    select: COLUMNS.join(","),
    where: `issued >= '${monthsAgo(MONTHS_READ)}' and aptype in ('GC', 'DEMOLITION')`,
  });
  return withWholeStreets(addressLayers.buffalo, projectsIn(buffalo, rows.flatMap((row) => readPermit(row) ?? [])));
}
