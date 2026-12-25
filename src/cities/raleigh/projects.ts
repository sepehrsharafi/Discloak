import { monthsAgo, positive, roundedPoint } from "../records";
import type { Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, quoted, recordPage, type Shape } from "../united-kingdom/arcgis";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { dayOfTime, isMinor, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { raleigh } from ".";

const PERMITS = "https://services.arcgis.com/v400IkDOw1ad7Yad/arcgis/rest/services/Building_Permits/FeatureServer/0";
/** Older permits have run out or are long finished. */
const APPLIED_SINCE = "2022-01-01";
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

export function toFiling(row: Row, shape?: Shape): Filing | null {
  const stage = stageOf(row);
  const address = siteAddress(row.originaladdress1);
  const spot = centerOf(shape);
  const work = row.proposedworkdescription ?? "";
  if (!stage || !address || !spot || (!isHouse(row) && isMinor(work))) return null;
  return {
    keys: [address],
    project: {
      id: row.permitnum,
      kind: "new_building",
      stage,
      address,
      district: "Raleigh",
      floors: positive(row.numberstories) ?? floorsIn(work),
      homes: positive(row.housingunitstotal) ?? homesIn(work) ?? (/^new residential/i.test(row.workclass) ? 1 : undefined),
      filedOn: dayOfTime(row.applieddate),
      permittedOn: dayOfTime(row.issueddate),
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await downloadLayer<Row>(PERMITS, {
    where:
      `applieddate>=DATE '${APPLIED_SINCE}' AND (workclass LIKE 'Townhouse%' OR workclass LIKE 'New Residential Dwelling%' OR ` +
      `workclass LIKE 'New Building%' OR workclass LIKE 'Shell Building%')`,
    outFields: COLUMNS,
    shapes: true,
  });
  return projectsIn(raleigh, rows.flatMap(({ attributes, geometry }) => toFiling(attributes, geometry) ?? []));
}
