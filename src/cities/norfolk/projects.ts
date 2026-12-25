import { openDataPortal } from "../canada-west/soda";
import { day, monthsAgo } from "../records";
import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import { locateInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { norfolk } from ".";

const portal = openDataPortal("data.norfolk.gov");
const PERMITS = "fahm-yuh4";
/** Older applications are mostly abandoned or long finished. */
const APPLIED_SINCE = "2022-01-01";
const MONTHS_PROPOSED_SHOWN = 36;

const COLUMNS = [
  "permit_number", "type", "work_type", "use_class", "use_type", "use_group", "status", "address", "application_date", "issue_date", "finaled_date",
] as const;

type Row = Partial<Record<(typeof COLUMNS)[number], string>> & { permit_number: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  portal.recordPage(PERMITS, COLUMNS, { column: "permit_number", value: id });

export function stageOf(
  row: Pick<Row, "status" | "application_date" | "issue_date" | "finaled_date">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const status = row.status ?? "";
  if (/expired|cancel|abandon|withdrawn|revoked|denied|void/i.test(status)) return null;
  if (/^(?:finaled|C\/O issued|closed|completed)/i.test(status) || row.finaled_date) return "finished";
  if (/stop work/i.test(status)) return "on_hold";
  if (row.issue_date || /^issued/i.test(status)) return "approved_to_build";
  if ((row.application_date ?? "") < tooOld) return null;
  return /^(?:reviews complete|approved|authorized|pending payment)/i.test(status) ? "plans_approved" : "proposed";
}

/** The building law's letters: U for sheds and garages, A-5 for places in the open. Without one, a commercial permit can be anything. */
const NOT_A_BUILDING = /^(?:U\b|A-5)/;

export function kindOf(row: Pick<Row, "type" | "work_type" | "use_class" | "use_group" | "use_type">): ProjectKind | null {
  if (row.type === "Demolition") return "demolition";
  if (NOT_A_BUILDING.test(row.use_group ?? "")) return null;
  return row.use_class === "Residential" || row.use_type === "Multi Family Dwelling" || /^[A-Z]-?\d?/.test(row.use_group ?? "") ? "new_building" : null;
}

export function homesOf({ use_group = "", use_type }: Pick<Row, "use_group" | "use_type">) {
  if (/duplex/i.test(use_group)) return 2;
  return use_type !== "Multi Family Dwelling" && /single family|townhouse|carriage house/i.test(use_group) ? 1 : undefined;
}

export function toFiling(row: Row, spotOf: (address: string) => LatLon | undefined): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.address);
  const spot = address && spotOf(address);
  if (!kind || !stage || !spot) return null;
  return {
    keys: [address],
    project: {
      id: row.permit_number,
      kind,
      stage,
      address,
      district: "Norfolk",
      homes: kind === "new_building" ? homesOf(row) : undefined,
      filedOn: day(row.application_date),
      permittedOn: day(row.issue_date),
      lat: spot.lat,
      lon: spot.lon,
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await portal.fetchAllRows<Row>(PERMITS, {
    select: COLUMNS.join(","),
    where:
      `application_date >= '${APPLIED_SINCE}' and ((type = 'Building' and work_type = 'New') or (type = 'Demolition' and work_type = 'Demolition'))`,
  });
  // Half of the permits come without a spot on the map.
  const spotOf = await locateInLayer(addressLayers.norfolk, rows.flatMap((row) => siteAddress(row.address) ?? []));
  return projectsIn(norfolk, rows.flatMap((row) => toFiling(row, spotOf) ?? []));
}
