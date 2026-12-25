import { openDataPortal } from "../canada-west/soda";
import { day, monthsAgo } from "../records";
import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import { locateInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { isMinor, pastDay, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { orlando } from ".";

const portal = openDataPortal("data.cityoforlando.net");
const PERMITS = "ryhf-m453";
/** Older applications are mostly abandoned or long finished. */
const PROCESSED_SINCE = "2022-01-01";
const MONTHS_PROPOSED_SHOWN = 36;

/** The table also names owners and contractors, and people in the names of projects. */
const LINKED_COLUMNS = [
  "permit_number", "application_type", "worktype", "plan_review_type", "application_status", "permit_address", "processed_date",
  "issue_permit_date", "final_date",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "coo_date", "project_name", "neighborhood"] as const;

type Row = Partial<Record<(typeof COLUMNS)[number], string>> & { permit_number: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  portal.recordPage(PERMITS, LINKED_COLUMNS, { column: "permit_number", value: id });

export function stageOf(
  row: Pick<Row, "application_status" | "issue_permit_date" | "processed_date" | "coo_date">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const status = row.application_status ?? "";
  if (/^finaled/i.test(status) || row.coo_date) return "finished";
  // Closed without a final inspection means nothing came of it.
  if (/^(?:closed|void|expired|withdrawn|denied)/i.test(status)) return null;
  if (/^hold/i.test(status)) return "on_hold";
  if (row.issue_permit_date) return "approved_to_build";
  return (row.processed_date ?? "") >= tooOld ? "proposed" : null;
}

export function kindOf(row: Pick<Row, "application_type" | "plan_review_type" | "project_name">): ProjectKind | null {
  const name = row.project_name ?? "";
  if (/^demolition/i.test(row.application_type ?? "")) return /interior|pool|garage|shed|partial|\bsign/i.test(name) ? null : "demolition";
  return isMinor(name) ? null : "new_building";
}

/** Numbers in the names of projects are plots and apartments. Only houses built one by one say how many homes there are. */
export function homesOf({ plan_review_type, project_name = "" }: Pick<Row, "plan_review_type" | "project_name">) {
  if (/duplex/i.test(project_name)) return 2;
  return plan_review_type === "Residential 1/2" && /\b(?:SFR|SFD|single[- ]family|town ?ho(?:me|use)|lot \d+)\b/i.test(project_name) ? 1 : undefined;
}

export function toFiling(row: Row, spotOf: (address: string) => LatLon | undefined): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.permit_address);
  const spot = address && spotOf(address);
  if (!kind || !stage || !spot) return null;
  return {
    keys: [address],
    project: {
      id: row.permit_number,
      kind,
      stage,
      address,
      district: "Orlando",
      homes: kind === "new_building" ? homesOf(row) : undefined,
      filedOn: day(row.processed_date),
      permittedOn: pastDay(day(row.issue_permit_date)),
      area: row.neighborhood ? [row.neighborhood] : undefined,
      lat: spot.lat,
      lon: spot.lon,
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  // The portal only answers short questions, so new buildings are picked out here.
  const download = (kind: string) =>
    portal.fetchAllRows<Row>(PERMITS, {
      select: COLUMNS.join(","),
      where: `processed_date >= '${PROCESSED_SINCE}' and starts_with(permit_number, '${kind}')`,
    });
  const [buildings, demolitions] = await Promise.all([download("BLD"), download("DEM")]);
  const rows = [...buildings.filter(({ worktype }) => worktype === "New"), ...demolitions];
  const spotOf = await locateInLayer(addressLayers.orlando, rows.flatMap((row) => siteAddress(row.permit_address) ?? []));
  return projectsIn(orlando, rows.flatMap((row) => toFiling(row, spotOf) ?? []));
}
