import { day, monthsAgo, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { addressFromLine } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { datasets, seattle } from "./open-data";

/** Older applications are mostly abandoned or long finished. */
const APPLIED_SINCE = "2020-01-01";
const MONTHS_PROPOSED_SHOWN = 36;
const MAJOR_CONVERSION_HOMES = 5;

/** The descriptions can name people, so the link to the record leaves them out. */
const LINKED_COLUMNS = [
  "permitnum", "permitclass", "statuscurrent", "applieddate", "issueddate", "expiresdate", "originaladdress1", "housingunitsadded",
] as const;
const PERMIT_COLUMNS = [...LINKED_COLUMNS, "permittypemapped", "permittypedesc", "description", "completeddate", "latitude", "longitude"] as const;
const LAND_USE_COLUMNS = [...LINKED_COLUMNS, "description", "latitude", "longitude"] as const;

type Row = Partial<Record<(typeof PERMIT_COLUMNS)[number], string>> & { permitnum: string; statuscurrent: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  seattle.recordPage(id.endsWith("-LU") ? datasets.landUse : datasets.permits, LINKED_COLUMNS, { column: "permitnum", value: id });

export function stageOfPermit(
  row: Pick<Row, "statuscurrent" | "issueddate" | "completeddate" | "applieddate">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const status = row.statuscurrent;
  if (/expired|withdrawn|cancel/i.test(status)) return null;
  if (row.completeddate || /^(?:completed|closed|inspections completed|approved to occupy)$/i.test(status)) return "finished";
  if (row.issueddate || /issued$/i.test(status)) return "approved_to_build";
  if ((row.applieddate ?? "") < tooOld) return null;
  return /^(?:ready for issuance|reviews completed)$/i.test(status) ? "plans_approved" : "proposed";
}

/** A decision about the use of land says the plans are fine. The building permit comes later. */
export function stageOfLandUse(
  row: Pick<Row, "statuscurrent" | "expiresdate" | "applieddate">,
  today = monthsAgo(0),
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  const status = row.statuscurrent;
  if (/expired|withdrawn|cancel|closed/i.test(status) || (row.expiresdate && row.expiresdate < today)) return null;
  if (/paused/i.test(status)) return "on_hold";
  if (/^(?:issued|completed|ready for issuance|final reviews completed)$/i.test(status)) {
    return row.expiresdate || (row.applieddate ?? "") >= tooOld ? "plans_approved" : null;
  }
  return (row.applieddate ?? "") >= tooOld ? "proposed" : null;
}

const NOT_A_BUILDING =
  /\b(?:deck|shed|garage|carport|tents?|temporary|trellis|pergola|canopy|retaining wall|fence|antennas?|tower crane|greenhouse|portables?|kiosk|trash|sign|dock|pier|stairs?|cabana|sauna|shelter|gazebo|play structure|rockery)\b/i;
const BUILDING = /\b(?:famil(?:y|ies)|dwellings?|townho\w+|rowho\w+|apartments?|residen\w+|stor(?:y|ies)|units?|hotel|office|building|school|warehouse|laboratory|facility|clinic|stadium|retail|commercial structure|service center|restaurant|church)\b/i;

export function kindOfPermit(row: Pick<Row, "permittypemapped" | "permittypedesc" | "description" | "housingunitsadded">): ProjectKind | null {
  const work = row.description ?? "";
  if (row.permittypemapped === "Demolition") {
    if (/interior|partial/i.test(work)) return null;
    return /\b(?:garage|shed|accessory|greenhouse|carport)\b/i.test(work) && !/\b(?:dwelling|famil\w+|residence|building|house|commercial)\b/i.test(work) ? null : "demolition";
  }
  const homes = Number(row.housingunitsadded ?? 0);
  if (row.permittypedesc !== "New") return homes >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
  if (homes > 0) return "new_building";
  if (/^\W*(?:replace|repair|alter)/i.test(work)) return null;
  const building = work.search(BUILDING);
  const other = work.search(NOT_A_BUILDING);
  return building >= 0 && (other < 0 || building < other) ? "new_building" : null;
}

/** Applications are also filed to redraw a border, to put up antennas or to use a building in another way. */
export const isNewBuilding = (description = "") =>
  /\bto (?:allow|construct|build)\b.{0,90}\b(?:buildings?|apartments?|townho\w+|rowho\w+|live-work|dwelling units?|hotel|structures?|residences?)\b/i.test(description) &&
  !/subdivi|boundary|communication utilit|temporary|to change the use|change of use|addition to|expan(?:d|sion)|alteration|existing building to remain and|unit lots|dock|environmentally critical/i.test(
    description.split(/early design|existing (?:building|structure)s? to be demolished/i)[0],
  );

export function toFiling(row: Row, isLandUse: boolean): Filing | null {
  const work = row.description ?? "";
  const kind = isLandUse ? (isNewBuilding(work) ? "new_building" : null) : kindOfPermit(row);
  const stage = isLandUse ? stageOfLandUse(row) : stageOfPermit(row);
  // "3843 B CARR PL N" is number 3843B.
  const address = addressFromLine((row.originaladdress1 ?? "").replace(/^(\d+) ([A-DF-MO-RT-VX-Z]) (?=\S+ \S)/, "$1$2 "));
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  if (!kind || !stage || !address || !lat || !lon) return null;
  const isDemolition = kind === "demolition";
  return {
    // Building permits often name the land use application they follow.
    keys: [address],
    project: {
      id: row.permitnum,
      kind,
      stage,
      address,
      district: "Seattle",
      floors: isDemolition ? undefined : floorsIn(work),
      homes: isDemolition ? undefined : (positive(row.housingunitsadded) ?? (kind === "new_building" ? homesIn(work) : undefined)),
      filedOn: day(row.applieddate),
      permittedOn: isLandUse ? undefined : day(row.issueddate),
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const [permits, landUse] = await Promise.all([
    seattle.fetchAllRows<Row>(datasets.permits, {
      select: PERMIT_COLUMNS.join(","),
      where: `applieddate >= '${APPLIED_SINCE}' and (permittypedesc = 'New' or permittypemapped = 'Demolition' or (permittypemapped = 'Building' and housingunitsadded::number >= ${MAJOR_CONVERSION_HOMES}))`,
    }),
    seattle.fetchAllRows<Row>(datasets.landUse, {
      select: LAND_USE_COLUMNS.join(","),
      where: `applieddate >= '${APPLIED_SINCE}' and permittypemapped = 'Master Use Permit'`,
    }),
  ]);
  return onePerSite([
    ...permits.flatMap((row) => toFiling(row, false) ?? []),
    ...landUse.flatMap((row) => toFiling(row, true) ?? []),
  ]);
}
