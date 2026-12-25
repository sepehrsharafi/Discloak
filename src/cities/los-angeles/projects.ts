import { day, monthsAgo, positive, roundedPoint, sumKnown } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { addressFromLine } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { datasets, losAngeles } from "./open-data";

/** Older applications are mostly abandoned or long finished. */
const SUBMITTED_SINCE = "2022-01-01";
/** An application runs out when nothing happens for this long. */
const MONTHS_WITHOUT_NEWS = 24;
const MAJOR_CONVERSION_HOMES = 5;

const COLUMNS = [
  "permit_nbr", "primary_address", "cpa", "permit_type", "permit_sub_type", "use_desc", "submitted_date", "issue_date",
  "cofo_date", "du_changed", "adu_changed", "status_desc", "status_date", "lat", "lon", "work_desc",
] as const;
/** The description can name people, so the link to the record leaves it out. */
const LINKED_COLUMNS = COLUMNS.filter((column) => column !== "work_desc");

type Row = Partial<Record<(typeof COLUMNS)[number], string>> & { permit_nbr: string; permit_type: string; status_desc: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  losAngeles.recordPage(datasets.permits, LINKED_COLUMNS, { column: "permit_nbr", value: id });

export function stageOf(
  row: Pick<Row, "status_desc" | "issue_date" | "cofo_date" | "status_date">,
  tooOld = monthsAgo(MONTHS_WITHOUT_NEWS),
): Stage | null {
  const status = row.status_desc;
  if (/expired|no progress|refund|revoke|withdrawn|cancel/i.test(status)) return null;
  if (row.cofo_date || /^cofo (?:issued|corrected)|finaled|closed/i.test(status)) return "finished";
  if (row.issue_date) return "approved_to_build";
  if (!row.status_date || row.status_date < tooOld) return null;
  if (/on hold/i.test(status)) return "on_hold";
  return /^(?:pc approved|ready to issue)/i.test(status) ? "plans_approved" : "proposed";
}

/** Structures that need a permit of their own, but are no building anyone would notice. */
const NOT_A_BUILDING_USE =
  /patio|garage - private|recreation room|carport|miscellaneous|storage building$|accessory (?:living|building)|canopy|temporary|dining area|keeping|cabana|greenhouse|retaining|trash/i;
const NOT_A_BUILDING =
  /\b(?:trellis|pergola|gazebo|shed|cabana|trash|canopy|canopies|carports?|patio cover|modular|trailers?|temporary|pre-?fab\w*|electrical building|storage container|recreation room|rec\.? room|pool house|detached garage|retaining wall|tents?|barn|play ?house|sauna)\b/i;
const NEW_HOME = /\b(?:dwelling|family|SF[DR]|ADU|duplex|apartments?|townho\w+|\d+[- ]?units?|homes?|house|residence)\b/i;

export function kindOf(
  row: Pick<Row, "permit_type" | "use_desc" | "permit_sub_type" | "work_desc" | "du_changed">,
): ProjectKind | null {
  const { use_desc: use = "", work_desc: work = "" } = row;
  if (row.permit_type === "Bldg-Demolition") {
    // Most are filed without saying what comes down.
    if (NOT_A_BUILDING_USE.test(use)) return null;
    return /\b(?:interior|garage|carport|pool|shed|patio|partial)\b/i.test(work) && !NEW_HOME.test(work) ? null : "demolition";
  }
  if (row.permit_type !== "Bldg-New") return Number(row.du_changed ?? 0) >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
  if (NOT_A_BUILDING_USE.test(use)) return null;
  if (positive(row.du_changed)) return "new_building";
  return NOT_A_BUILDING.test(work) && !NEW_HOME.test(work) ? null : "new_building";
}

export function homesOf(row: Pick<Row, "permit_type" | "du_changed" | "adu_changed" | "use_desc" | "permit_sub_type" | "work_desc">) {
  const added = positive(sumKnown([positive(row.du_changed), positive(row.adu_changed)]));
  const described = homesIn(row.work_desc ?? "");
  // For an existing building the city counts the homes that are added, not those it will have.
  if (row.permit_type !== "Bldg-New") return added === described ? added : undefined;
  if (added) return added;
  if (row.use_desc === "Accessory Dwelling Unit") return described ?? 1;
  return row.permit_sub_type === "Commercial" && !NEW_HOME.test(row.work_desc ?? "") ? undefined : described;
}

/** "22010-10001-03350" adds to "22010-10000-03350". */
export const basePermit = (number: string) => number.replace(/-(\d{2})\d{3}-/, "-$1000-");

/** The names the city cuts short to fit several into one field. */
const FULL_NAMES: Record<string, string> = {
  "Woodland Hill": "Woodland Hills", Cahuenga: "Cahuenga Pass", "E LaTuna Cyn": "East La Tuna Canyon",
  "Lakevw Ter": "Lake View Terrace", "Shadow Hls": "Shadow Hills", Tu: "Tujunga",
};

/** Changes to plans the city already has. They say little about the building itself. */
const isSupplement = (row: Pick<Row, "permit_nbr" | "work_desc">) =>
  basePermit(row.permit_nbr) !== row.permit_nbr || /^.{0,60}\b(?:supplement\w*|revision) (?:permit )?to\b/i.test(row.work_desc ?? "");

/** "Brentwood - Pacific Palisades" are two neighborhoods. */
export const areaOf = (planArea?: string) =>
  planArea
    ?.split(",")[0]
    .split("-")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => FULL_NAMES[name] ?? name);

/** What can follow a street: "1-48", "#3 & 4", "(REAR)", "BLDG C", "G". */
const UNIT =
  /( (?:ST|AVE|BLVD|DR|PL|WAY|LN|LANE|RD|ROAD|CT|TER|CIR|HWY|WALK|TR|BROADWAY)) (?:[#(\d-]|(?:BLDG|LOT|UNITS?|APT|STE|SUITE|ADU|REAR|BACK|FRONT|NONE|TBD|N\/A)\b|[A-Z]-[A-Z]$|(?![NSEW]$)[A-Z]{1,2}$).*$/i;

/** One building: "1249-1249 1/2 N GOWER ST A" is 1249 North Gower Street. */
export const siteAddress = (recorded = "") =>
  addressFromLine(recorded.replace(/^(\d+)(?:-\1)?(?: \d\/\d)?(?:-(?:\d+ )?\d\/\d)? /, "$1 ").replace(UNIT, "$1"));

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.primary_address);
  const [lat, lon] = [Number(row.lat), Number(row.lon)];
  if (!kind || !stage || !address || !lat || !lon) return null;
  if (isSupplement(row) && (stage === "proposed" || stage === "plans_approved")) return null;
  return {
    keys: [address, basePermit(row.permit_nbr)],
    project: {
      id: row.permit_nbr,
      kind,
      stage,
      address,
      district: "Los Angeles",
      floors: kind === "new_building" ? floorsIn(row.work_desc ?? "") : undefined,
      homes: kind === "demolition" ? undefined : homesOf(row),
      filedOn: day(row.submitted_date),
      permittedOn: day(row.issue_date),
      area: areaOf(row.cpa),
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await losAngeles.fetchAllRows<Row>(datasets.permits, {
    select: COLUMNS.join(","),
    where: `submitted_date >= '${SUBMITTED_SINCE}' and (permit_type in ('Bldg-New', 'Bldg-Demolition') or (permit_type in ('Bldg-Alter/Repair', 'Bldg-Addition') and du_changed::number >= ${MAJOR_CONVERSION_HOMES}))`,
  });
  return onePerSite(rows.flatMap((row) => toFiling(row) ?? []));
}
