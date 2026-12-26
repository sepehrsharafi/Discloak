import { MONTHS_READ, monthsAgo, positive } from "../records";
import type { Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, quoted, recordPage, type Shape } from "../shared/arcgis";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { dayOfTime, isMinor, projectsIn, siteAddress } from "../united-states/permits";
import { toFiling } from "../united-states/sites";
import { raleigh } from ".";

const PERMITS = "https://services.arcgis.com/v400IkDOw1ad7Yad/arcgis/rest/services/Building_Permits/FeatureServer/0";
const MONTHS_PROPOSED_SHOWN = 36;

/** The table also names owners and contractors. They are never asked for. */
const LINKED_COLUMNS = [
  "permitnum", "workclass", "permitclassmapped", "statuscurrent", "originaladdress1", "applieddate", "issueddate", "cocissueddate",
  "housingunitstotal", "numberstories",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "proposedworkdescription"] as const;

type Row = {
  permitnum: string;
  workclass: string;
  permitclassmapped: string | null;
  statuscurrent: string | null;
  originaladdress1: string | null;
  applieddate: number | null;
  issueddate: number | null;
  cocissueddate: number | null;
  housingunitstotal: number | string | null;
  numberstories: number | string | null;
  proposedworkdescription: string | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) => recordPage(PERMITS, `permitnum=${quoted(id)}`, LINKED_COLUMNS);

export function stageOf(
  row: Pick<Row, "statuscurrent" | "applieddate" | "issueddate" | "cocissueddate">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const status = row.statuscurrent ?? "";
  if (/expired|void|withdrawn|cancel|denied/i.test(status)) return null;
  if (/^complete/i.test(status) || row.cocissueddate) return "finished";
  if (/hold|stop work/i.test(status)) return "on_hold";
  if (/^(?:issued|active)$/i.test(status) || row.issueddate) return "approved_to_build";
  if ((dayOfTime(row.applieddate) ?? "") < tooOld) return null;
  return /^(?:ready|delayed) /i.test(status) ? "plans_approved" : "proposed";
}

/** The records keep a trailing space in some of these. */
const isHouse = (row: Pick<Row, "workclass">) => /^(?:townhouse|new residential)/i.test(row.workclass);

export function readPermit(row: Row, shape?: Shape) {
  const work = row.proposedworkdescription ?? "";
  return toFiling({
    id: row.permitnum,
    kind: isHouse(row) || !isMinor(work) ? "new_building" : null,
    stage: stageOf(row),
    address: siteAddress(row.originaladdress1),
    spot: centerOf(shape),
    district: "Raleigh",
    floors: positive(row.numberstories) ?? floorsIn(work),
    homes: positive(row.housingunitstotal) ?? homesIn(work) ?? (/^new residential/i.test(row.workclass) ? 1 : undefined),
    filedOn: dayOfTime(row.applieddate),
    permittedOn: dayOfTime(row.issueddate),
  });
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await downloadLayer<Row>(PERMITS, {
    where:
      `applieddate>=DATE '${monthsAgo(MONTHS_READ)}' AND (workclass LIKE 'Townhouse%' OR workclass LIKE 'New Residential Dwelling%' OR ` +
      `workclass LIKE 'New Building%' OR workclass LIKE 'Shell Building%')`,
    outFields: COLUMNS,
    shapes: true,
  });
  return projectsIn(raleigh, rows.flatMap(({ attributes, geometry }) => readPermit(attributes, geometry) ?? []));
}
