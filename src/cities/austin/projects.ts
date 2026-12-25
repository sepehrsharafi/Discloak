import { day, monthsAgo, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { addressFromLine } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { austin, datasets } from "./open-data";

/** Older permits have run out or are long finished. */
const ISSUED_SINCE = "2022-01-01";
const MONTHS_PROPOSED_SHOWN = 36;
/** A site plan is good for three years. */
const MONTHS_PLAN_LASTS = 36;

/** Both tables also name applicants, owners and contractors. They are never asked for. */
const LINKED_PERMIT_COLUMNS = [
  "permit_number", "permit_class", "work_class", "status_current", "permit_location", "applieddate", "issue_date", "completed_date",
  "number_of_floors", "housing_units",
] as const;
const PERMIT_COLUMNS = [...LINKED_PERMIT_COLUMNS, "original_address1", "description", "latitude", "longitude"] as const;
const LINKED_PLAN_COLUMNS = [
  "folderrsn", "permit_number", "case_type", "sub_type", "status", "status_date", "application_start_date", "approval_date", "proposed_land_use",
  "street_number", "street_prefix", "street_name", "street_type",
] as const;
const PLAN_COLUMNS = [...LINKED_PLAN_COLUMNS, "case_name", "description_of_work", "latitude", "longitude"] as const;

type PermitRow = Partial<Record<(typeof PERMIT_COLUMNS)[number], string>> & { permit_number: string; permit_class: string; status_current: string };
type PlanRow = Partial<Record<(typeof PLAN_COLUMNS)[number], string>> & { folderrsn: string; status: string };

/** Site plans get their "SP" number only after a while, so they go by the number of their folder: "plan-13632353". */
export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  id.startsWith("plan-")
    ? austin.recordPage(datasets.sitePlans, LINKED_PLAN_COLUMNS, { column: "folderrsn", value: id.slice("plan-".length) })
    : austin.recordPage(datasets.permits, LINKED_PERMIT_COLUMNS, { column: "permit_number", value: id });

export function stageOfPermit({ status_current: status }: Pick<PermitRow, "status_current">): Stage | null {
  if (status === "Final") return "finished";
  if (status === "Active") return "approved_to_build";
  return /^(?:on hold|inactive pending)/i.test(status) ? "on_hold" : null;
}

export function stageOfPlan(
  row: Pick<PlanRow, "status" | "approval_date" | "application_start_date">,
  [planTooOld, applicationTooOld] = [monthsAgo(MONTHS_PLAN_LASTS), monthsAgo(MONTHS_PROPOSED_SHOWN)],
): Stage | null {
  if (/^(?:approved|cc approved)/i.test(row.status)) return (row.approval_date ?? "") >= planTooOld ? "plans_approved" : null;
  if (/expired|withdrawn|inactive|closed|abort|void|reject|denied/i.test(row.status)) return null;
  return (row.application_start_date ?? "") >= applicationTooOld ? "proposed" : null;
}

/** The classes for boat docks, sheds, garages and walls. */
const NOT_A_BUILDING_CLASS = /^[CR]- ?(?:329|330|437|438|325|649)\b|^R- ?649/;
const NOT_A_BUILDING =
  /\b(?:portables?|canopy|canopies|tents?|circus|dumpster|shade structures?|temporary(?! building permit)|electrical building|substation|trailers?|guard ?(?:house|shack)|pavilion|pump house|kiosk|restroom building|storage shed|carports?|gazebo|void(?:ed)?)\b/i;
const HOMES_CLASS = /^[CR]- ?10[1-6]\b/;

export function kindOfPermit(row: Pick<PermitRow, "permit_class" | "work_class" | "description">): ProjectKind | null {
  if (NOT_A_BUILDING_CLASS.test(row.permit_class)) return null;
  if (row.work_class === "Demolition") return /\b(?:partial|interior)\b/i.test(row.description ?? "") ? null : "demolition";
  return !HOMES_CLASS.test(row.permit_class) && NOT_A_BUILDING.test(row.description ?? "") ? null : "new_building";
}

const PLANNED_BUILDING =
  /\b(?:multi-? ?family|mulit-? ?family|apartments?|residential|condo\w*|townho\w+|housing|homes|hotel|office|retail|restaurant|mixed-? ?use|warehouse|school|church|clinic|hospital|store|shop|building|new development|commercial development|industrial|service center|showroom|car ?wash|worship|education\w*|rebuild|\w+ facility)\b/i;
const OTHER_PLAN =
  /\b(?:boat ?docks?|bulkhead|lift station|revis(?:e|ion)|trails?|utilit(?:y|ies) (?:line|improvement|extension)|water ?line|wastewater|wireless|cell tower|correction|detention|pond|swimming pool|sidewalk|parking lot|remodel|existing building|demoli\w+|drainage|solar|substation|telecommunications?|tower|previously approved|amenity center|athletic fields? only|ramps?)\b/i;

export const isNewBuilding = (description = "") => PLANNED_BUILDING.test(description) && !OTHER_PLAN.test(description);

/** "13001 HARRIS RIDGE BLVD BLDG 3" is one of several buildings on a site, "SVRD" the road beside a highway. */
export const siteAddress = (location = "") =>
  addressFromLine(
    location
      .replace(/(?:\s+|-+)(?:BLDG?|UNIT|APT|STE|SUITE|SVRD|LOT|GARAGE)\b.*$|--.*$/i, "")
      .replace(/ (?:NB|SB|EB|WB)$/, "")
      .replace(/ (US \d+) HWY$/, " $1"),
  );

export function fromPermit(row: PermitRow): Filing | null {
  const kind = kindOfPermit(row);
  const stage = stageOfPermit(row);
  const address = siteAddress(row.permit_location ?? row.original_address1);
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  if (!kind || !stage || !address || !lat || !lon) return null;
  const isNew = kind === "new_building";
  return {
    keys: [address],
    project: {
      id: row.permit_number,
      kind,
      stage,
      address,
      district: "Austin",
      floors: isNew ? positive(row.number_of_floors) : undefined,
      // Shops and offices have one home in the records too.
      homes: isNew && HOMES_CLASS.test(row.permit_class) ? positive(row.housing_units) : undefined,
      filedOn: day(row.applieddate),
      permittedOn: day(row.issue_date),
      ...roundedPoint(lat, lon),
    },
  };
}

export function fromPlan(row: PlanRow): Filing | null {
  const stage = stageOfPlan(row);
  const street = [row.street_prefix, row.street_name, row.street_type].filter(Boolean).join(" ");
  const address = siteAddress(`${row.street_number ?? ""} ${street}`);
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  const work = row.description_of_work ?? "";
  if (!stage || !address || !lat || !lon || !isNewBuilding(`${row.proposed_land_use ?? ""}. ${work}`)) return null;
  return {
    keys: [address],
    project: {
      id: `plan-${row.folderrsn}`,
      kind: "new_building",
      stage,
      address,
      district: "Austin",
      floors: floorsIn(work),
      homes: homesIn(work),
      filedOn: day(row.application_start_date),
      ...roundedPoint(lat, lon),
    },
  };
}

/** Each building of a complex has its own permit and its own homes. Together they are what comes to the street. */
export function withWholeSite(filings: Filing[]): Filing[] {
  const homes = new Map<string, number>();
  const siteKey = ({ project }: Filing) => `${project.kind} ${project.stage} ${project.address}`;
  for (const filing of filings) homes.set(siteKey(filing), (homes.get(siteKey(filing)) ?? 0) + (filing.project.homes ?? 0));
  return filings.map((filing) => ({ ...filing, project: { ...filing.project, homes: homes.get(siteKey(filing)) || undefined } }));
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const [permits, plans] = await Promise.all([
    austin.fetchAllRows<PermitRow>(datasets.permits, {
      select: PERMIT_COLUMNS.join(","),
      where: `permittype = 'BP' and issue_date >= '${ISSUED_SINCE}' and work_class in ('New', 'Shell', 'Demolition')`,
    }),
    austin.fetchAllRows<PlanRow>(datasets.sitePlans, {
      select: PLAN_COLUMNS.join(","),
      where: `case_type = 'Site Plan' and application_start_date >= '${ISSUED_SINCE}'`,
    }),
  ]);
  return onePerSite([...withWholeSite(permits.flatMap((row) => fromPermit(row) ?? [])), ...plans.flatMap((row) => fromPlan(row) ?? [])]);
}
