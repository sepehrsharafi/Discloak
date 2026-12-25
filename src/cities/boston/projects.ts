import { day, monthsAgo, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { addressFromLine } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { fetchTable, recordUrl, tables } from "./open-data";
import { lotIdOf } from "./owners";

/** Older permits are rarely closed, even when the building has long been there. */
const ISSUED_SINCE = "2022-01-01";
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
  /^[A-Z]+\d+$/.test(id) ? recordUrl(tables.permits, { permitnumber: id }, LINKED_COLUMNS) : PROJECT_PAGES + id;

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
const areaOf = (neighborhood: string | null) => (neighborhood && neighborhood !== "Boston" ? [neighborhood] : undefined);
const spotKey = (row: Pick<PermitRow, "property_id">) => `spot ${row.property_id}`;

export function fromPermit(row: PermitRow, movedInOn?: string): Filing | null {
  const kind = kindOfPermit(row);
  const address = addressFromLine(row.address ?? "");
  const [lat, lon] = [Number(row.y_latitude), Number(row.x_longitude)];
  if (!kind || !address || !row.permitnumber || !lat || !lon) return null;
  const issued = day(row.issued_date);
  const isDone = row.status === "Closed" || (movedInOn !== undefined && movedInOn >= (issued ?? ""));
  const work = row.comments ?? "";
  return {
    keys: [`${address} ${row.city}`, spotKey(row)],
    project: {
      id: row.permitnumber,
      kind,
      stage: isDone ? "finished" : row.status === "Stop Work" ? "on_hold" : "approved_to_build",
      address,
      district: row.city ?? "Boston",
      lotId: lotIdOf(row.parcel_id),
      floors: kind === "new_building" ? floorsIn(work) : undefined,
      homes: kind === "new_building" ? homesIn(work) : undefined,
      permittedOn: isDone ? (movedInOn ?? issued) : issued,
      area: areaOf(row.city),
      ...roundedPoint(lat, lon),
    },
  };
}

export function fromDevelopment(row: DevelopmentRow, tooOld = monthsAgo(MONTHS_WITHOUT_NEWS)): Filing | null {
  const stage = stageOfDevelopment(row);
  const address = addressFromLine([row.project_street_number, row.project_street_name, row.project_street_suffix].filter(Boolean).join(" "));
  const id = row.website_url?.toLowerCase().replace(/\/+$/, "").split("/development-projects/")[1];
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  const [filed, approved] = [isoDay(row.last_filed_date), isoDay(row.last_board_approved_date)];
  if (!stage || !address || !id || !lat || !lon || [filed ?? "", approved ?? ""].sort()[1] < tooOld) return null;
  return {
    keys: [`${address} ${row.neighborhood}`, ...(row.sam_ids?.split(",") ?? []).map((spot) => `spot ${spot.trim()}`)],
    project: {
      id,
      kind: "new_building",
      stage,
      address,
      district: row.neighborhood ?? "Boston",
      floors: floorsIn(row.description ?? ""),
      homes: positive(row.total_residential_units),
      filedOn: filed,
      area: areaOf(row.neighborhood),
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const [permits, developments] = await Promise.all([
    fetchTable<PermitRow>(
      tables.permits,
      PERMIT_COLUMNS,
      `"issued_date">='${ISSUED_SINCE}' AND "worktype" IN ('ERECT','NEWCON','RAZE') AND "permittypedescr" IN ('Erect/New Construction','Foundation Permit','Short Form Bldg Permit','${CERTIFICATE}')`,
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
