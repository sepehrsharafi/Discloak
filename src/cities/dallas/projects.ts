import { openDataPortal } from "../canada-west/soda";
import type { ProjectKind, StoredProject } from "../types";
import { locateInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { isMinor, isProbablyDone, isWholeDemolition, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { dallas } from ".";

const portal = openDataPortal("www.dallasopendata.com");
const PERMITS = "e7gq-4sah";
const YEARS = 4;

/** The table also names contractors, and people in its descriptions. */
const LINKED_COLUMNS = ["permit_number", "permit_type", "issued_date", "street_address", "zip_code", "land_use"] as const;
const COLUMNS = [...LINKED_COLUMNS, "work_description"] as const;

type Row = Partial<Record<(typeof COLUMNS)[number], string>> & { permit_number: string; permit_type: string };

const HOUSES = "Residential New Construction Permit";
const NEW = [HOUSES, "Commercial New Construction Permit", "Phase - New Construction"];
const DEMOLITION = ["Residential Demolition Permit", "Commercial Demolition Permit"];

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  portal.recordPage(PERMITS, LINKED_COLUMNS, { column: "permit_number", value: id });

/** "12/01/26" is the first of December. */
export function dayOf(date = "") {
  const [, month, day, year] = date.match(/^(\d\d)\/(\d\d)\/(\d\d)$/) ?? [];
  return year && `20${year}-${month}-${day}`;
}

export function kindOf(row: Pick<Row, "permit_type" | "land_use" | "work_description">): ProjectKind | null {
  const work = row.work_description ?? "";
  if (DEMOLITION.includes(row.permit_type)) return isWholeDemolition(work) ? "demolition" : null;
  return isMinor(work) || /PARKING|UNDEVELOPED/.test(row.land_use ?? "") ? null : "new_building";
}

export function toFiling(row: Row, spotOf: (address: string) => { lat: number; lon: number } | undefined): Filing | null {
  const kind = kindOf(row);
  const address = siteAddress(row.street_address);
  const spot = address && spotOf(address);
  const permittedOn = dayOf(row.issued_date);
  if (!kind || !spot || !permittedOn) return null;
  const work = row.work_description ?? "";
  const isNew = kind === "new_building";
  const homes = isNew ? homesIn(work) : undefined;
  return {
    keys: [address],
    project: {
      id: row.permit_number,
      kind,
      stage: isProbablyDone(permittedOn, row.permit_type === HOUSES ? 1 : homes) ? "finished" : "approved_to_build",
      address,
      district: "Dallas",
      floors: isNew ? floorsIn(work) : undefined,
      homes,
      permittedOn,
      lat: spot.lat,
      lon: spot.lon,
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const thisYear = new Date().getUTCFullYear();
  // The dates are text, so they can only be asked for by their ending.
  const years = Array.from({ length: YEARS + 1 }, (_, back) => `issued_date like '%/${String(thisYear - back).slice(2)}'`);
  const rows = await portal.fetchAllRows<Row>(PERMITS, {
    select: COLUMNS.join(","),
    where: `permit_type in (${[...NEW, ...DEMOLITION].map((type) => `'${type}'`).join(",")}) and (${years.join(" or ")})`,
  });
  const spotOf = await locateInLayer(addressLayers.dallas, rows.flatMap((row) => siteAddress(row.street_address) ?? []));
  return projectsIn(dallas, rows.flatMap((row) => toFiling(row, spotOf) ?? []));
}
