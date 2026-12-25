import { properCase } from "../canada-west/addresses";
import { day, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { properAddress } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { chicago, datasets } from "./open-data";
import { lotIdOf } from "./owners";

/** Older permits have run out or are long finished. */
const ISSUED_SINCE = "2022-01-01";
const MAJOR_CONVERSION_HOMES = 5;

const NEW_CONSTRUCTION = "PERMIT - NEW CONSTRUCTION";
const DEMOLITION = "PERMIT - WRECKING/DEMOLITION";
const RENOVATION = "PERMIT - RENOVATION/ALTERATION";

/** The table also names owners and contractors. They are never asked for. */
const LINKED_COLUMNS = [
  "permit_", "permit_type", "permit_status", "permit_milestone", "application_start_date", "issue_date", "street_number",
  "street_direction", "street_name", "residential_unit_change", "community_area", "pin_list",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "latitude", "longitude", "work_description"] as const;

type Row = Partial<Record<(typeof COLUMNS)[number], string>> & { permit_: string; permit_type: string };

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  chicago.recordPage(datasets.permits, LINKED_COLUMNS, { column: "permit_", value: id });

export function stageOf({ permit_status: status = "" }: Pick<Row, "permit_status">): Stage | null {
  if (status === "COMPLETE") return "finished";
  // A permit is suspended when nobody has come to inspect the work for months.
  if (status === "SUSPENDED") return "on_hold";
  return /^(?:ACTIVE|PHASED PERMITTING)$/.test(status) ? "approved_to_build" : null;
}

const EVENT =
  /\b(?:tents?|temporary (?:structures?|stages?|platforms?|erection)|stages?|erection starts|permit expires|festival|concert|bleachers|scaffold\w*|trailers?|ice rink|carnival|reinstatement)\b/i;
const NOT_A_BUILDING =
  /^(?:(?!\b(?:residen\w+|dwelling|family|D\.? ?U\b|units?|stor(?:y|ies)|building|apartments?)).)*\b(?:garage|park|playground|fence|parking|pergola|deck|porch|antenna|tower crane|billboard|pool|shed|carport|canop(?:y|ies)|cell|monopole|turf)\b/i;
/** Work on a building that stands already, or a change to an earlier permit. */
const CHANGE = /^.{0,40}\b(?:revisions? to|renovation of|replace(?:ment)?|interior build-?out)\b/i;
const BUILD_OUT = /\b(?:build-?out|tenant improvement)\b/i;
const FROM_THE_GROUND = /\b(?:erect|new construction|new building|core and shell)\b/i;
/** "NEW 2 CAR GARAGE FOR EXISTING RESIDENCE", but not a house that comes with a garage. */
const ONLY_A_GARAGE = /\b(?:legali[sz]\w+|existing) .{0,60}\b(?:garage|porch|deck)\b|\b(?:new|erect|build|construct)\w* (?:an? )?(?:new )?(?:one|two|three|[1-6])?[\s-]*(?:car )?(?:detached |private |frame |masonry )*garage\b/i;
const REAL_BUILDING =
  /\b(?:new|erect\w*|construct\w*|proposed|full|build|foundations?|caissons?|enclosure|superstructure|\d+[\s-]*stor(?:y|ies)|(?:one|two|three|four|five|six)[\s-]+stor(?:y|ies))\b.{0,90}\b(?:residen\w+|dwelling|D\.? ?U|famil(?:y|ies)|units?|apartments?|townho\w+|homes?|house|building|bldg|stor(?:y|ies)|hotel|school|warehouse|restaurant|store|facility|hospital|office|stadium)\b/i;

export function kindOf(row: Pick<Row, "permit_type" | "work_description" | "residential_unit_change">): ProjectKind | null {
  const work = (row.work_description ?? "").replace(/\s+/g, " ");
  if (row.permit_type === DEMOLITION) return /OF (?:AN? )?(?:RESIDENTIAL )?(?:PRIVATE )?GARAGE\b(?!.*BUILDING)/i.test(work) ? null : "demolition";
  if (row.permit_type === RENOVATION) return Number(row.residential_unit_change ?? 0) >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
  if (row.permit_type !== NEW_CONSTRUCTION || EVENT.test(work) || CHANGE.test(work) || NOT_A_BUILDING.test(work)) return null;
  if (BUILD_OUT.test(work) && !FROM_THE_GROUND.test(work)) return null;
  // Whatever comes first is what the permit is for.
  const garage = work.search(ONLY_A_GARAGE);
  const building = work.search(REAL_BUILDING);
  if (building < 0) return null;
  return garage >= 0 && garage <= building ? null : "new_building";
}

export function toFiling(row: Row, areas: Map<string, string>): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const [lat, lon] = [Number(row.latitude), Number(row.longitude)];
  if (!kind || !stage || !row.street_number || !row.street_name || !lat || !lon) return null;
  const work = row.work_description ?? "";
  const address = properAddress(row.street_number, [row.street_direction, row.street_name].filter(Boolean).join(" "));
  const area = areas.get(row.community_area ?? "");
  const added = positive(row.residential_unit_change);
  return {
    keys: [address],
    project: {
      id: row.permit_,
      kind,
      stage,
      address,
      district: "Chicago",
      lotId: lotIdOf(row.pin_list?.split("|")[0]),
      floors: kind === "new_building" ? floorsIn(work) : undefined,
      homes: kind === "new_building" ? (homesIn(work) ?? added) : undefined,
      filedOn: day(row.application_start_date),
      permittedOn: day(row.issue_date),
      area: area ? [area] : undefined,
      ...roundedPoint(lat, lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const [rows, communities] = await Promise.all([
    chicago.fetchAllRows<Row>(datasets.permits, {
      select: COLUMNS.join(","),
      where: `issue_date >= '${ISSUED_SINCE}' and (permit_type in ('${NEW_CONSTRUCTION}', '${DEMOLITION}') or (permit_type = '${RENOVATION}' and residential_unit_change::number >= ${MAJOR_CONVERSION_HOMES}))`,
    }),
    chicago.fetchAllRows<{ area_numbe: string; community: string }>(datasets.communityAreas, {
      select: "area_numbe,community",
      where: "community is not null",
    }),
  ]);
  const areas = new Map(communities.map(({ area_numbe, community }) => [area_numbe, properCase(community).replace("Ohare", "O'Hare")]));
  return onePerSite(rows.flatMap((row) => toFiling(row, areas) ?? []));
}
