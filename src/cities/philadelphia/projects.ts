import { day, monthsAgo, positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { addressFromLine } from "../united-states/addresses";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { type Filing, onePerSite } from "../united-states/sites";
import { fetchSql, queryUrl, text } from "./open-data";
import { lotIdOf } from "./owners";

/** Many permits are never closed. Even large buildings are there after four years. */
const MONTHS_SHOWN = 48;
/** A zoning permit is good for three years. */
const MONTHS_ZONING_LASTS = 36;

/** The table also names owners and contractors. They are never asked for. */
const LINKED_COLUMNS =
  "permitnumber, permittype, typeofwork, status, address, permitissuedate, numberofunits, numberofstories, certificateofoccupancydate";

export type Row = {
  permitnumber: string;
  permittype: string;
  typeofwork: string;
  status: string;
  address: string | null;
  scope: string | null;
  issued: string | null;
  moved_in: string | null;
  units: string | number | null;
  stories: string | number | null;
  lot: string | null;
  lat: number | null;
  lon: number | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  queryUrl(`SELECT ${LINKED_COLUMNS} FROM permits WHERE permitnumber=${text(id)}`);

const isZoning = ({ permittype }: Pick<Row, "permittype">) => permittype === "Zoning";

export function stageOf(row: Pick<Row, "permittype" | "status" | "moved_in" | "issued">, tooOld = monthsAgo(MONTHS_ZONING_LASTS)): Stage | null {
  if (/expired|cancel|refused|revoked/i.test(row.status)) return null;
  const isDone = Boolean(row.moved_in) || /^completed/i.test(row.status);
  // Zoning is the first step. When it is completed, the building permit tells the rest.
  if (isZoning(row)) return isDone || (row.issued ?? "") < tooOld ? null : "plans_approved";
  if (isDone) return "finished";
  return /stop work/i.test(row.status) ? "on_hold" : "approved_to_build";
}

const NEW_STRUCTURE =
  /\b(?:erection|construction|erect|construct|development) (?:of )?(?:an? |the |one |two |three |new |\(?\d+\)? )?(?:(?!addition|deck|fence|sign|garage|shed|pool|accessory|roof|wall|existing|rear |third|second|patio|porch|antenna|canopy|stair)[\w(),'/"-]+\s+){0,9}?(?:structures?|buildings?|dwellings?|townho\w+|homes?|houses?|residences?|units?)\b/i;
const NOT_A_BUILDING =
  /\b(?:containment|tanks?|dugout|canopy|shed|trash|dumpster|retaining wall|antenna|pavilion|playground|gazebo|bleachers|kiosk|fence|garage only|equipment pad|bus shelter|temporary|trailer|pergola)\b/i;

export function kindOf(row: Pick<Row, "permittype" | "typeofwork" | "scope" | "units">): ProjectKind | null {
  const work = (row.scope ?? "").replace(/\s+/g, " ");
  if (row.permittype === "Demolition") return /\b(?:partial|interior|garage|shed|porch|deck)\b/i.test(work) && !/\bcomplete/i.test(work) ? null : "demolition";
  if (isZoning(row)) return NEW_STRUCTURE.test(work) && !NOT_A_BUILDING.test(work) ? "new_building" : null;
  return NOT_A_BUILDING.test(work) && !homesIn(work) ? null : "new_building";
}

/** Everything that is no home has one unit in the records. */
export function homesOf({ units, scope, permittype }: Pick<Row, "units" | "scope" | "permittype">) {
  const [recorded, described] = [positive(units), homesIn(scope ?? "")];
  if (recorded && (recorded > 1 || permittype === "Residential Building")) return recorded;
  return described;
}

export function toFiling(row: Row): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = addressFromLine(row.address ?? "");
  if (!kind || !stage || !address || !row.lat || !row.lon) return null;
  const isNew = kind === "new_building";
  const issued = day(row.issued);
  return {
    keys: [address],
    project: {
      id: row.permitnumber,
      kind,
      stage,
      address,
      district: "Philadelphia",
      lotId: lotIdOf(row.lot),
      floors: isNew ? (positive(row.stories) ?? floorsIn(row.scope ?? "")) : undefined,
      homes: isNew ? homesOf(row) : undefined,
      // The records only know when a permit was issued. For zoning that is the first anyone heard of the plans.
      filedOn: isZoning(row) ? issued : undefined,
      permittedOn: isZoning(row) ? undefined : issued,
      ...roundedPoint(row.lat, row.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await fetchSql<Row>(
    `SELECT permitnumber, permittype, typeofwork, status, address, approvedscopeofwork AS scope, permitissuedate AS issued, ` +
      `certificateofoccupancydate AS moved_in, numberofunits AS units, numberofstories AS stories, opa_account_num AS lot, ` +
      `ST_Y(the_geom) AS lat, ST_X(the_geom) AS lon FROM permits WHERE permitissuedate >= '${monthsAgo(MONTHS_SHOWN)}' AND (` +
      `(permittype IN ('Building','Residential Building') AND typeofwork = 'New Construction') OR ` +
      `(permittype = 'Demolition' AND typeofwork IN ('Minor Demolition','Major Demolition','City Demolition')) OR ` +
      `(permittype = 'Zoning' AND typeofwork IN ('New construction, addition, GFA change','Combined Lot Line Relocation and New Development')))`,
  );
  return onePerSite(rows.flatMap((row) => toFiling(row) ?? []));
}
