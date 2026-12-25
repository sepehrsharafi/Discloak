import { openDataPortal } from "../canada-west/soda";
import { day, positive, roundedPoint } from "../records";
import type { ProjectKind, StoredProject } from "../types";
import { addressLayers } from "../united-states/address-layers";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { isNewBuilding, isProbablyDone, isWholeDemolition, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { withWholeStreets } from "../united-states/whole-streets";
import { buffalo } from ".";

const portal = openDataPortal("data.buffalony.gov");
const PERMITS = "9p2d-f3yt";
/** Older permits have run out or are long finished. */
const ISSUED_SINCE = "2022-01-01";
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

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  // The city leaves out whether it is a street or an avenue.
  const address = siteAddress(row.stname);
  const permittedOn = day(row.issued);
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  if (!kind || !address || !permittedOn || !lat || !lon) return null;
  const work = plainWork(row.descofwork);
  const homes = kind === "demolition" ? undefined : (positive(row.units_added) ?? homesIn(work));
  return {
    keys: [address],
    project: {
      id: row.apno,
      kind,
      stage: isProbablyDone(permittedOn, homes) ? "finished" : "approved_to_build",
      address,
      district: "Buffalo",
      floors: kind === "new_building" ? floorsIn(work) : undefined,
      homes,
      permittedOn,
      area: row.neighborhood ? [row.neighborhood] : undefined,
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await portal.fetchAllRows<Row>(PERMITS, {
    select: COLUMNS.join(","),
    where: `issued >= '${ISSUED_SINCE}' and aptype in ('GC', 'DEMOLITION')`,
  });
  return withWholeStreets(addressLayers.buffalo, projectsIn(buffalo, rows.flatMap((row) => toFiling(row) ?? [])));
}
