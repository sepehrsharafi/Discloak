import { openDataPortal } from "../canada-west/soda";
import { day, monthsAgo, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { addressLayers } from "../united-states/address-layers";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { isNewBuilding, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { withWholeStreets } from "../united-states/whole-streets";
import { mesa } from ".";

const portal = openDataPortal("citydata.mesaaz.gov");
const PERMITS = "dzpk-hxfb";
/** Older applications are mostly abandoned or long finished. */
const OPENED_SINCE = "2022-01-01";
const MONTHS_PROPOSED_SHOWN = 36;

/** The table also names contractors, and people in its descriptions. */
const LINKED_COLUMNS = [
  "permit_number", "permit_type", "type_of_work", "status", "property_address", "opened_date", "issued_date", "finaled_date",
  "number_of_dwelling_units",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "description_of_work", "latitude", "longitude"] as const;

type Row = Partial<Record<(typeof COLUMNS)[number], string>> & { permit_number: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  portal.recordPage(PERMITS, LINKED_COLUMNS, { column: "permit_number", value: id });

export function stageOf(row: Pick<Row, "status" | "opened_date">, tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN)): Stage | null {
  const status = row.status ?? "";
  if (/expired|void|withdrawn|cancel|denied/i.test(status)) return null;
  // Certificates of completion and of occupancy.
  if (/^(?:C of [CO] issued|temporary C of O|finaled|closed)/i.test(status)) return "finished";
  if (/^issued/i.test(status)) return "approved_to_build";
  if ((row.opened_date ?? "") < tooOld) return null;
  return /^ready to issue/i.test(status) ? "plans_approved" : "proposed";
}

const HOUSE = /^(?:Single Family|Two-Family)/;

export function kindOf(row: Pick<Row, "type_of_work" | "description_of_work">): ProjectKind | null {
  if (HOUSE.test(row.type_of_work ?? "")) return "new_building";
  return isNewBuilding(row.description_of_work) ? "new_building" : null;
}

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.property_address);
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  if (!kind || !stage || !address || !lat || !lon) return null;
  const work = row.description_of_work ?? "";
  const isHome = HOUSE.test(row.type_of_work ?? "") || row.type_of_work === "Multi-Family Residential";
  return {
    keys: [address],
    project: {
      id: row.permit_number,
      kind,
      stage,
      address,
      district: "Mesa",
      floors: floorsIn(work),
      homes: isHome ? (positive(row.number_of_dwelling_units) ?? homesIn(work)) : undefined,
      filedOn: day(row.opened_date),
      permittedOn: day(row.issued_date),
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await portal.fetchAllRows<Row>(PERMITS, {
    select: COLUMNS.join(","),
    where:
      `opened_date >= '${OPENED_SINCE}' and type_of_work in ('Single Family (Detached)','Single Family (Attached)','Two-Family Duplex',` +
      `'Multi-Family Residential','Commercial/Industrial Projects','Other Commercial')`,
  });
  return withWholeStreets(addressLayers.mesa, projectsIn(mesa, rows.flatMap((row) => toFiling(row) ?? [])));
}
