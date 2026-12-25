import { day, monthsAgo, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { isMinor, isWholeDemolition, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { newOrleans as city } from ".";
import { datasets, newOrleans } from "./open-data";

/** Older applications are mostly abandoned or long finished. */
const FILED_SINCE = "2022-01-01";
const MONTHS_PROPOSED_SHOWN = 36;

/** The table also names owners and applicants, and people in its descriptions. */
const LINKED_COLUMNS = ["numstring", "type", "currentstatus", "address", "landuse", "filingdate", "issuedate", "currentstatusdate"] as const;
const COLUMNS = [...LINKED_COLUMNS, "description", "location_1"] as const;

type Row = Partial<Record<Exclude<(typeof COLUMNS)[number], "location_1">, string>> & {
  numstring: string;
  location_1?: { latitude: string; longitude: string };
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  newOrleans.recordPage(datasets.permits, LINKED_COLUMNS, { column: "numstring", value: id });

export function stageOf(
  row: Pick<Row, "currentstatus" | "filingdate" | "issuedate">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const status = row.currentstatus ?? "";
  if (/void|expired|denied|withdr|cancel|revoked/i.test(status)) return null;
  if (/^(?:finaled|inspections finaled|closed|complete)|certificate of/i.test(status)) return "finished";
  if (/stop work|hold/i.test(status)) return "on_hold";
  if (row.issuedate) return "approved_to_build";
  return (row.filingdate ?? "") >= tooOld ? "proposed" : null;
}

export function kindOf(row: Pick<Row, "type" | "landuse" | "description">): ProjectKind | null {
  if (/demolition/i.test(row.type ?? "")) return isWholeDemolition(row.description) ? "demolition" : null;
  return /accessory/i.test(row.landuse ?? "") || isMinor(row.description) ? null : "new_building";
}

const HOMES: Record<string, number> = { "Single Family": 1, "Two-Family": 2 };

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.address);
  const [lat, lon] = [Number(row.location_1?.latitude), Number(row.location_1?.longitude)];
  if (!kind || !stage || !address || !lat || !lon) return null;
  const isNew = kind === "new_building";
  const work = row.description ?? "";
  return {
    keys: [address],
    project: {
      id: row.numstring,
      kind,
      stage,
      address,
      district: "New Orleans",
      floors: isNew ? floorsIn(work) : undefined,
      homes: isNew ? (HOMES[row.landuse ?? ""] ?? homesIn(work)) : undefined,
      filedOn: day(row.filingdate),
      permittedOn: day(row.issuedate),
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await newOrleans.fetchAllRows<Row>(datasets.permits, {
    select: COLUMNS.join(","),
    where: `filingdate >= '${FILED_SINCE}' and type in ('New Construction', 'Demolition', 'City IDC Demolition')`,
  });
  return projectsIn(city, rows.flatMap((row) => toFiling(row) ?? []));
}
