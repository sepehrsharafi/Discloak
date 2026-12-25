import { monthsAgo, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, quoted, recordPage, type Shape } from "../united-kingdom/arcgis";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { dayOfTime, isMinor, isProbablyDone, isWholeDemolition, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { cleveland } from ".";

const PERMITS = "https://services3.arcgis.com/dty2kHktVXHrqO8i/arcgis/rest/services/Building_Permits/FeatureServer/0";
/** Older permits have run out or are long finished. */
const FILED_SINCE = "2022-01-01";
const MONTHS_PROPOSED_SHOWN = 36;

/** The table also names contractors, and people in its descriptions. */
const LINKED_COLUMNS = [
  "PERMIT_ID", "PERMIT_TYPE", "PERMIT_SUBTYPE", "JOB_DESCRIPTION", "USE_GROUP_1", "PRIMARY_ADDRESS", "FILE_DATE", "ISSUE_DATE",
  "CURRENT_TASK", "CURRENT_TASK_STATUS",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "WORK_DESCRIPTION", "DW_Neighborhood"] as const;

type Row = {
  PERMIT_ID: string;
  PERMIT_TYPE: string;
  PERMIT_SUBTYPE: string | null;
  JOB_DESCRIPTION: string;
  USE_GROUP_1: string | null;
  PRIMARY_ADDRESS: string | null;
  FILE_DATE: number | null;
  ISSUE_DATE: number | null;
  CURRENT_TASK: string | null;
  CURRENT_TASK_STATUS: string | null;
  WORK_DESCRIPTION: string | null;
  DW_Neighborhood: string | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) => recordPage(PERMITS, `PERMIT_ID=${quoted(id)}`, LINKED_COLUMNS);

export function stageOf(
  row: Pick<Row, "PERMIT_SUBTYPE" | "FILE_DATE" | "ISSUE_DATE" | "CURRENT_TASK" | "CURRENT_TASK_STATUS">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const [task, status] = [row.CURRENT_TASK ?? "", row.CURRENT_TASK_STATUS ?? ""];
  if (/discard|non-compliant|withdrawn|denied|void/i.test(status)) return null;
  if (/^(?:closure|certificate review)$/i.test(task) && !/reopened/i.test(status)) return "finished";
  if (row.ISSUE_DATE) {
    // Half of the permits for houses are never closed.
    return row.PERMIT_SUBTYPE === "Residential" && isProbablyDone(dayOfTime(row.ISSUE_DATE), 1) ? "finished" : "approved_to_build";
  }
  return (dayOfTime(row.FILE_DATE) ?? "") >= tooOld ? "proposed" : null;
}

export function kindOf(row: Pick<Row, "JOB_DESCRIPTION" | "WORK_DESCRIPTION">): ProjectKind | null {
  const work = row.WORK_DESCRIPTION ?? "";
  if (/demolition/i.test(row.JOB_DESCRIPTION)) return isWholeDemolition(work) ? "demolition" : null;
  return isMinor(work.replace(/\s+/g, " ").replace(/^.*?(?=\b(?:erect|construct|build)\b)/i, "")) ? null : "new_building";
}

export function homesOf(row: Pick<Row, "USE_GROUP_1" | "WORK_DESCRIPTION">) {
  const described = homesIn(row.WORK_DESCRIPTION ?? "");
  if (described) return described;
  if (/^one family/i.test(row.USE_GROUP_1 ?? "")) return 1;
  return /^two family/i.test(row.USE_GROUP_1 ?? "") ? 2 : undefined;
}

export function toFiling(row: Row, shape?: Shape): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.PRIMARY_ADDRESS?.replace(/\bAVENUE AVE\b/i, "AVE"));
  const spot = centerOf(shape);
  if (!kind || !stage || !address || !spot) return null;
  const isNew = kind === "new_building";
  return {
    keys: [address],
    project: {
      id: row.PERMIT_ID,
      kind,
      stage,
      address,
      district: "Cleveland",
      floors: isNew ? floorsIn(row.WORK_DESCRIPTION ?? "") : undefined,
      homes: isNew ? homesOf(row) : undefined,
      filedOn: dayOfTime(row.FILE_DATE),
      permittedOn: dayOfTime(row.ISSUE_DATE),
      area: row.DW_Neighborhood ? [row.DW_Neighborhood] : undefined,
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await downloadLayer<Row>(PERMITS, {
    where:
      `FILE_DATE>=DATE '${FILED_SINCE}' AND PERMIT_TYPE IN ('Building Permit','Construction Project') AND ` +
      `JOB_DESCRIPTION IN ('New Construction','New Building','Demolition')`,
    outFields: COLUMNS,
    shapes: true,
  });
  return projectsIn(cleveland, rows.flatMap(({ attributes, geometry }) => toFiling(attributes, geometry) ?? []));
}
