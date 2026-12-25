import { openDataPortal } from "../canada-west/soda";
import { day, monthsAgo, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { cincinnati } from ".";

const portal = openDataPortal("data.cincinnati-oh.gov");
const PERMITS = "uhjb-xac9";
/** Older applications are mostly abandoned or long finished. */
const APPLIED_SINCE = "2022-01-01";
const MONTHS_PROPOSED_SHOWN = 36;

/** The table also names companies and people who applied. They are never asked for. */
const LINKED_COLUMNS = [
  "permitnum", "description", "permittypemapped", "workclass", "statuscurrentmapped", "originaladdress1", "applieddate", "issueddate",
  "completeddate", "units", "proposeduse",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "statuscurrent", "neighborhood", "latitude", "longitude"] as const;

type Row = Partial<Record<(typeof COLUMNS)[number], string>> & { permitnum: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  portal.recordPage(PERMITS, LINKED_COLUMNS, { column: "permitnum", value: id });

export function stageOf(
  row: Pick<Row, "statuscurrent" | "applieddate" | "completeddate">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const status = row.statuscurrent ?? "";
  if (/^(?:withdrwn|app_exp|voided|revoked|subperm)/i.test(status)) return null;
  if (/^(?:closed|tempcofo)/i.test(status) || row.completeddate) return "finished";
  if (/^hold/i.test(status)) return "on_hold";
  if (/^(?:issued|engrchng)/i.test(status)) return "approved_to_build";
  if ((row.applieddate ?? "") < tooOld) return null;
  return /^(?:approved|paid|aprv_nr)/i.test(status) ? "plans_approved" : "proposed";
}

/** The building law's letter for sheds, garages and fences is U. */
const NOT_A_BUILDING = /^"?U\b/;

export function kindOf(row: Pick<Row, "permittypemapped" | "proposeduse">): ProjectKind | null {
  if (row.permittypemapped === "Wrecking") return "demolition";
  return NOT_A_BUILDING.test(row.proposeduse ?? "") ? null : "new_building";
}

const isHome = (use = "") => /1-2-3 FM|R-[23]/.test(use);

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.originaladdress1);
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  if (!kind || !stage || !address || !lat || !lon) return null;
  return {
    keys: [address],
    project: {
      id: row.permitnum,
      kind,
      stage,
      address,
      district: "Cincinnati",
      homes: kind === "new_building" && isHome(row.proposeduse) ? positive(row.units) : undefined,
      filedOn: day(row.applieddate),
      permittedOn: day(row.issueddate),
      area: row.neighborhood && row.neighborhood !== "N/A" ? [row.neighborhood] : undefined,
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await portal.fetchAllRows<Row>(PERMITS, {
    select: COLUMNS.join(","),
    where:
      `applieddate >= '${APPLIED_SINCE}' and ((permittypemapped = 'Building' and workclass in ('RNEW', 'CNEW')) or ` +
      `(permittypemapped = 'Wrecking' and workclass in ('RDMO', 'CDMO')))`,
  });
  return projectsIn(cincinnati, rows.flatMap((row) => toFiling(row) ?? []));
}
