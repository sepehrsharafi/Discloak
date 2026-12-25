import { day, monthsAgo, positive, roundedPoint } from "../records";
import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import { addressFromLine, properAddress } from "../united-states/addresses";
import { floorsIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { datasets, sanFrancisco, text } from "./open-data";

/** Large projects take many years here, so what counts is when something last happened. */
const FILED_SINCE = "2015-01-01";
const MONTHS_WITHOUT_NEWS = 36;
const PLANNED_SINCE = "2019-01-01";
const MAJOR_CONVERSION_HOMES = 5;
const LOTS_PER_REQUEST = 200;
/** The portal turns down requests that follow each other too quickly. */
const PAUSE = 1_500;

const PERMIT_COLUMNS = [
  "permit_number", "permit_type", "status", "filed_date", "issued_date", "last_permit_activity_date", "block", "lot",
  "street_number", "street_name", "street_suffix", "number_of_proposed_stories", "existing_units", "proposed_units",
  "neighborhoods_analysis_boundaries", "location", "primary_address_flag", "description",
] as const;
/** Descriptions can name people, so the link to the record leaves them out. */
const LINKED_COLUMNS = PERMIT_COLUMNS.filter((column) => !["description", "location", "primary_address_flag"].includes(column));

type PermitRow = Partial<Record<Exclude<(typeof PERMIT_COLUMNS)[number], "location">, string>> & {
  permit_number: string;
  permit_type: string;
  status: string;
  location?: { coordinates: [lon: number, lat: number] };
};

const PLANNING_COLUMNS = [
  "record_id", "record_status", "project_address", "block", "lot", "open_date", "close_date", "building_permits",
  "number_of_units_prop", "description",
] as const;
type PlanningRow = Partial<Record<(typeof PLANNING_COLUMNS)[number], string>> & { record_id: string; record_status: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  id.endsWith("PRJ")
    ? `https://sfplanninggis.org/pim?search=${id}`
    : sanFrancisco.recordPage(datasets.permits, LINKED_COLUMNS, { column: "permit_number", value: id });

export function stageOfPermit(row: Pick<PermitRow, "status" | "issued_date">): Stage | null {
  if (row.status === "complete") return "finished";
  if (row.status === "suspend") return "on_hold";
  if (row.status === "issued" || (row.status === "reinstated" && row.issued_date)) return "approved_to_build";
  if (row.status === "approved") return "plans_approved";
  return /^(?:filed|plancheck|reinstated|triage)$/.test(row.status) ? "proposed" : null;
}

export function stageOfPlan(row: Pick<PlanningRow, "record_status">): Stage | null {
  const status = row.record_status;
  if (/cancel|withdrawn|complete|disapproved/i.test(status)) return null;
  if (/hold/i.test(status)) return "on_hold";
  if (/approv/i.test(status)) return "plans_approved";
  // "Closed" alone does not say how it ended.
  return /^closed/i.test(status) ? null : "proposed";
}

const NOT_A_BUILDING = /\b(?:shed|garage only|tents?|trellis|canopy|kiosk|trash enclosure|retaining wall|temporary|pergola|gazebo|swimming pool)\b/i;

export function kindOfPermit(
  row: Pick<PermitRow, "permit_type" | "existing_units" | "proposed_units" | "description">,
): ProjectKind | null {
  const homes = Number(row.proposed_units ?? 0);
  if (row.permit_type === "6") return /\b(?:garage|shed|interior|partial)\b/i.test(row.description ?? "") ? null : "demolition";
  if (row.permit_type === "3") return homes - Number(row.existing_units ?? 0) >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
  return homes === 0 && NOT_A_BUILDING.test(row.description ?? "") ? null : "new_building";
}

/** Permits have street types of their own: "Tr" is a terrace, "Cr" a circle. */
const PERMIT_STREET_TYPES: Record<string, string> = { Tr: "TER", So: "SOUTH", No: "NORTH", Sw: "STWY", Cg: "CROSSING", Pg: "PSGE" };

/** "Castro/Upper Market" are two neighborhoods. */
const areaOf = (neighborhood?: string) => neighborhood?.split("/");
const lotKey = (block?: string, lot?: string) => (block && lot ? `lot ${block}${lot}` : undefined);
const known = (keys: (string | undefined)[]) => keys.filter((key) => key !== undefined);

export function fromPermit(row: PermitRow, tooOld = monthsAgo(MONTHS_WITHOUT_NEWS)): Filing | null {
  const kind = kindOfPermit(row);
  const stage = stageOfPermit(row);
  if (!kind || !stage || !row.location || !row.street_number || !row.street_name) return null;
  if (stage !== "finished" && (row.last_permit_activity_date ?? row.filed_date ?? "") < tooOld) return null;
  const suffix = row.street_suffix ?? "";
  const address = properAddress(row.street_number, `${row.street_name} ${PERMIT_STREET_TYPES[suffix] ?? suffix}`.trim());
  const [lon, lat] = row.location.coordinates;
  return {
    keys: [address, `permit ${row.permit_number}`],
    project: {
      id: row.permit_number,
      kind,
      stage,
      address,
      district: "San Francisco",
      floors: kind === "demolition" ? undefined : positive(row.number_of_proposed_stories),
      homes: kind === "demolition" ? undefined : positive(row.proposed_units),
      filedOn: day(row.filed_date),
      permittedOn: day(row.issued_date),
      area: areaOf(row.neighborhoods_analysis_boundaries),
      ...roundedPoint(lat, lon),
    },
  };
}

type Spot = LatLon & { area?: string[] };

export function fromPlan(row: PlanningRow, spots: Map<string, Spot>, tooOld = monthsAgo(MONTHS_WITHOUT_NEWS)): Filing | null {
  const stage = stageOfPlan(row);
  const lot = lotKey(row.block, row.lot);
  const spot = lot && spots.get(lot);
  const address = addressFromLine((row.project_address ?? "").replace(/,? San Francisco.*$|\s+\d{5}(?:-\d{4})?$/i, ""));
  if (!stage || !spot || !address) return null;
  // An approval is good for three years.
  if (stage === "plans_approved" && (row.close_date ?? row.open_date ?? "") < tooOld) return null;
  const permits = row.building_permits?.match(/\d{12}/g) ?? [];
  return {
    keys: [address, ...permits.map((number) => `permit ${number}`)],
    project: {
      id: row.record_id,
      kind: "new_building",
      stage,
      address,
      district: "San Francisco",
      floors: floorsIn(row.description ?? ""),
      homes: positive(row.number_of_units_prop),
      filedOn: day(row.open_date),
      area: spot.area,
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

/** Plans come without a location, so it is looked up by the piece of land. */
async function fetchSpots(lots: string[]) {
  type Row = { parcel_number: string; latitude: string; longitude: string; nhood?: string };
  const spots = new Map<string, Spot>();
  for (let start = 0; start < lots.length; start += LOTS_PER_REQUEST) {
    await new Promise((resolve) => setTimeout(resolve, PAUSE));
    const batch = lots.slice(start, start + LOTS_PER_REQUEST).map(text).join(",");
    const rows = await sanFrancisco.fetchAllRows<Row>(datasets.addresses, {
      select: "parcel_number,latitude,longitude,nhood",
      where: `parcel_number in (${batch})`,
    });
    for (const row of rows) {
      const spot = { lat: Number(row.latitude), lon: Number(row.longitude), area: areaOf(row.nhood) };
      if (spot.lat && spot.lon) spots.set(`lot ${row.parcel_number}`, spot);
    }
  }
  return spots;
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const [permitRows, planRows] = await Promise.all([
    sanFrancisco.fetchAllRows<PermitRow>(datasets.permits, {
      select: PERMIT_COLUMNS.join(","),
      where: `filed_date >= '${FILED_SINCE}' and (permit_type in ('1', '2', '6') or (permit_type = '3' and proposed_units::number >= ${MAJOR_CONVERSION_HOMES}))`,
    }),
    sanFrancisco.fetchAllRows<PlanningRow>(datasets.planning, {
      select: PLANNING_COLUMNS.join(","),
      where: `record_type = 'PRJ' and new_construction = 'CHECKED' and open_date >= '${PLANNED_SINCE}'`,
    }),
  ]);
  const lots = planRows.flatMap(({ block, lot }) => known([block && lot && `${block}${lot}`]));
  const spots = await fetchSpots([...new Set(lots)]);
  // A building on a corner has a row for every address. The main one comes first.
  permitRows.sort((a, b) => (b.primary_address_flag ?? "").localeCompare(a.primary_address_flag ?? ""));
  return onePerSite([...permitRows.flatMap((row) => fromPermit(row) ?? []), ...planRows.flatMap((row) => fromPlan(row, spots) ?? [])]);
}
