import { fetchRecords, recordUrl } from "../canada-east/ckan";
import { day, monthsAgo, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { isMinor, isNewBuilding, isProbablyDone, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { pittsburgh } from ".";

const PERMITS = "f4d1177a-f597-4c32-8cbf-7885f56253f6";
/** Older permits have run out or are long finished. */
const ISSUED_SINCE = "2022-01-01";
const MONTHS_PLAN_LASTS = 36;

/** The table also names owners and contractors. They are never asked for. */
const LINKED_COLUMNS = ["permit_id", "permit_type", "work_type", "commercial_or_residential", "status", "issue_date", "address"] as const;
const COLUMNS = [...LINKED_COLUMNS, "work_description", "neighborhood", "latitude", "longitude"] as const;

type Row = {
  permit_id: string;
  permit_type: string;
  work_type: string | null;
  commercial_or_residential: string | null;
  status: string | null;
  issue_date: string | null;
  address: string | null;
  work_description: string | null;
  neighborhood: string | null;
  latitude: number | null;
  longitude: number | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) => recordUrl("pittsburgh", PERMITS, { permit_id: id }, LINKED_COLUMNS);

/** The step before the building permit. */
const PLANS = "Building & Development Application";

export function stageOf(
  row: Pick<Row, "permit_type" | "status" | "issue_date" | "commercial_or_residential">,
  tooOld = monthsAgo(MONTHS_PLAN_LASTS),
): Stage | null {
  const status = row.status ?? "";
  if (/expired|revoked|withdrawn|denied|void/i.test(status)) return null;
  if (row.permit_type === PLANS) {
    if (!row.issue_date) return "proposed";
    return row.issue_date >= tooOld ? "plans_approved" : null;
  }
  if (/^completed/i.test(status)) return "finished";
  if (/stop work/i.test(status)) return "on_hold";
  if (!row.issue_date) return "proposed";
  return isProbablyDone(row.issue_date, row.commercial_or_residential === "Residential" ? 1 : undefined) ? "finished" : "approved_to_build";
}

export function kindOf(row: Pick<Row, "permit_type" | "work_type" | "work_description">): ProjectKind | null {
  const work = row.work_description ?? "";
  if (row.permit_type === "Demolition Permit") return "demolition";
  if (row.permit_type === PLANS) return isNewBuilding(work) ? "new_building" : null;
  return isMinor(work) ? null : "new_building";
}

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.address);
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  if (!kind || !stage || !address || !lat || !lon) return null;
  const isNew = kind === "new_building";
  const isPlan = row.permit_type === PLANS;
  const work = row.work_description ?? "";
  return {
    keys: [address],
    project: {
      id: row.permit_id,
      kind,
      stage,
      address,
      district: "Pittsburgh",
      floors: isNew ? floorsIn(work) : undefined,
      homes: isNew ? homesIn(work) : undefined,
      // The records only know when something was approved. For plans that is the first anyone heard of them.
      filedOn: isPlan ? day(row.issue_date) : undefined,
      permittedOn: isPlan ? undefined : day(row.issue_date),
      area: row.neighborhood ? [row.neighborhood] : undefined,
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await fetchRecords<Row>("pittsburgh", PERMITS, {
    fields: COLUMNS,
    filters: {
      permit_type: ["BUILDING", "Demolition Permit", PLANS],
      work_type: ["NEW CONSTRUCTION", "New Construction", "COMPLETE DEMOLITION", "CITY FUNDED DEMOLITION"],
    },
  });
  const recent = rows.filter(({ issue_date }) => !issue_date || issue_date >= ISSUED_SINCE);
  return projectsIn(pittsburgh, recent.flatMap((row) => toFiling(row) ?? []));
}
