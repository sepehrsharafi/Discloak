import { day, MONTHS_READ, monthsAgo, positive } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { recordUrl } from "../shared/ckan";
import { addressFromLine } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { onePerSite, toFiling } from "../united-states/sites";
import { fetchTable, tables } from "./open-data";
import { lotIdOf } from "./owners";

/** A project the board approved long ago and nobody started is not coming soon. */
const MONTHS_WITHOUT_NEWS = 60;

const LINKED_COLUMNS = [
  "permitnumber", "worktype", "permittypedescr", "status", "issued_date", "expiration_date", "occupancytype", "address", "city",
  "parcel_id",
] as const;
const PERMIT_COLUMNS = [...LINKED_COLUMNS, "comments", "property_id", "y_latitude", "x_longitude"] as const;
type PermitRow = Record<(typeof PERMIT_COLUMNS)[number], string | null>;

const DEVELOPMENT_COLUMNS = [
  "project_street_number", "project_street_name", "project_street_suffix", "neighborhood", "project_status", "last_filed_date",
  "last_board_approved_date", "total_residential_units", "sam_ids", "description", "website_url", "latitude", "longitude",
] as const;
type DevelopmentRow = Record<(typeof DEVELOPMENT_COLUMNS)[number], string | null>;

const PROJECT_PAGES = "https://www.bostonplans.org/projects/development-projects/";
const CERTIFICATE = "Certificate of Occupancy";

/** Permits have numbers such as "ERT1777184". Everything else is the last part of a web address. */
export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  /^[A-Z]+\d+$/.test(id) ? recordUrl("boston", tables.permits, { permitnumber: id }, LINKED_COLUMNS) : PROJECT_PAGES + id;

const PART_OF_A_BUILDING = /\b(?:garage|shed|interior|partial|chimney|porch|deck|storage tank|pool|canopy|selective)\b/i;
const WHOLE_BUILDING = /\b(?:house|dwelling|famil(?:y|ies)|residence|(?:entire|existing|stor(?:y|ies)|whole) (?:\w+ )?(?:building|structure))\b/i;
const NOT_A_BUILDING = /\b(?:tent|shed|trailer|temporary|garage only|antenna|pergola|gazebo|sign)\b/i;

export function kindOfPermit({ worktype, comments }: Pick<PermitRow, "worktype" | "comments">): ProjectKind | null {
  const work = comments ?? "";
  if (worktype === "RAZE") return PART_OF_A_BUILDING.test(work) && !WHOLE_BUILDING.test(work) ? null : "demolition";
  return NOT_A_BUILDING.test(work) && !homesIn(work) && !/\bstor(?:y|ies)\b/i.test(work) ? null : "new_building";
}

export function stageOfDevelopment({ project_status: status }: Pick<DevelopmentRow, "project_status">): Stage | null {
  if (status === "Permitted / Under Construction") return "approved_to_build";
  if (status === "Board Approved") return "plans_approved";
  return status === "Under Review" || status === "Letter of Intent" ? "proposed" : null;
}

/** "5/14/2026" becomes "2026-05-14". */
export function isoDay(date?: string | null) {
  const [, month, dayOfMonth, year] = date?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) ?? [];
  return year && `${year}-${month.padStart(2, "0")}-${dayOfMonth.padStart(2, "0")}`;
}

/** Downtown the records only say "Boston". */
const neighborhoodOf = (recorded: string | null) => (recorded === "Boston" ? undefined : recorded);
const spotKey = (row: Pick<PermitRow, "property_id">) => `spot ${row.property_id}`;

export function fromPermit(row: PermitRow, movedInOn?: string) {
  const issued = day(row.issued_date);
  const isDone = row.status === "Closed" || (movedInOn !== undefined && movedInOn >= (issued ?? ""));
  const work = row.comments ?? "";
  if (!row.permitnumber) return null;
  return toFiling({
    keys: [spotKey(row)],
    id: row.permitnumber,
    kind: kindOfPermit(row),
    stage: isDone ? "finished" : row.status === "Stop Work" ? "on_hold" : "approved_to_build",
    address: addressFromLine(row.address ?? ""),
    spot: { lat: Number(row.y_latitude), lon: Number(row.x_longitude) },
    district: row.city ?? "Boston",
    lotId: lotIdOf(row.parcel_id),
    floors: floorsIn(work),
    homes: homesIn(work),
    permittedOn: isDone ? (movedInOn ?? issued) : issued,
    neighborhood: neighborhoodOf(row.city),
  });
}

export function fromDevelopment(row: DevelopmentRow, tooOld = monthsAgo(MONTHS_WITHOUT_NEWS)) {
  const id = row.website_url?.toLowerCase().replace(/\/+$/, "").split("/development-projects/")[1];
  const [filed, approved] = [isoDay(row.last_filed_date), isoDay(row.last_board_approved_date)];
  if (!id || [filed ?? "", approved ?? ""].sort()[1] < tooOld) return null;
  return toFiling({
    keys: row.sam_ids?.split(",").map((spot) => `spot ${spot.trim()}`),
    id,
    kind: "new_building",
    stage: stageOfDevelopment(row),
    address: addressFromLine([row.project_street_number, row.project_street_name, row.project_street_suffix].filter(Boolean).join(" ")),
    spot: { lat: Number(row.latitude), lon: Number(row.longitude) },
    district: row.neighborhood ?? "Boston",
    floors: floorsIn(row.description ?? ""),
    homes: positive(row.total_residential_units),
    filedOn: filed,
    neighborhood: neighborhoodOf(row.neighborhood),
  });
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const [permits, developments] = await Promise.all([
    fetchTable<PermitRow>(
      tables.permits,
      PERMIT_COLUMNS,
      `"issued_date">='${monthsAgo(MONTHS_READ)}' AND "worktype" IN ('ERECT','NEWCON','RAZE') AND "permittypedescr" IN ('Erect/New Construction','Foundation Permit','Short Form Bldg Permit','${CERTIFICATE}')`,
    ),
    fetchTable<DevelopmentRow>(tables.developments, DEVELOPMENT_COLUMNS, `"project_status"<>'Construction Complete'`),
  ]);
  // Nobody closes the permit when people move in, but the building gets a certificate.
  const movedIn = new Map<string, string>();
  for (const row of permits) {
    const issued = day(row.issued_date);
    if (row.permittypedescr !== CERTIFICATE || !issued) continue;
    const known = movedIn.get(spotKey(row));
    if (!known || issued > known) movedIn.set(spotKey(row), issued);
  }
  return onePerSite([
    ...permits
      .filter((row) => row.permittypedescr !== CERTIFICATE)
      .flatMap((row) => fromPermit(row, row.worktype === "RAZE" ? undefined : movedIn.get(spotKey(row))) ?? []),
    ...developments.flatMap((row) => fromDevelopment(row) ?? []),
  ]);
}
