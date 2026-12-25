import { positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, quoted, recordPage, type Shape } from "../united-kingdom/arcgis";
import { dayOfTime, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { columbus } from ".";

const PERMITS = "https://services1.arcgis.com/9yy6msODkIBzkUXU/arcgis/rest/services/Building_Permits/FeatureServer/0";
/** Older permits have run out or are long finished. */
const ISSUED_SINCE = "2022-01-01";

/** The table also names applicants. They are never asked for. */
const COLUMNS = [
  "B1_ALT_ID", "B1_PER_TYPE", "B1_PER_SUB_TYPE", "B1_PER_CATEGORY", "SITE_ADDRESS", "PERMIT_STATUS", "ISSUED_DT", "VALUE_DESC", "UNITS", "SQFT",
] as const;

type Row = {
  B1_ALT_ID: string;
  B1_PER_SUB_TYPE: string;
  SITE_ADDRESS: string | null;
  PERMIT_STATUS: string | null;
  ISSUED_DT: number | null;
  VALUE_DESC: string | null;
  UNITS: number | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) => recordPage(PERMITS, `B1_ALT_ID=${quoted(id)}`, COLUMNS);

export function stageOf({ PERMIT_STATUS: status }: Pick<Row, "PERMIT_STATUS">): Stage | null {
  if (!status || /expired|void|withdrawn|cancel/i.test(status)) return null;
  return /final inspection approved|occupancy/i.test(status) ? "finished" : "approved_to_build";
}

const NOT_A_BUILDING = /^(?:structures other than|public works|additions|mechanical|parking garages|all other buildings and structures demolition)/i;

export function kindOf(row: Pick<Row, "B1_PER_SUB_TYPE" | "VALUE_DESC">): ProjectKind | null {
  if (row.B1_PER_SUB_TYPE === "Demolition") return "demolition";
  return NOT_A_BUILDING.test(row.VALUE_DESC ?? "") ? null : "new_building";
}

const isHome = (description: string | null) => /famil/i.test(description ?? "");

export function toFiling(row: Row, shape?: Shape): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.SITE_ADDRESS);
  const spot = centerOf(shape);
  if (!kind || !stage || !address || !spot) return null;
  return {
    keys: [address],
    project: {
      id: row.B1_ALT_ID,
      kind,
      stage,
      address,
      district: "Columbus",
      homes: kind === "new_building" && isHome(row.VALUE_DESC) ? positive(row.UNITS) : undefined,
      permittedOn: dayOfTime(row.ISSUED_DT),
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await downloadLayer<Row>(PERMITS, {
    where: `ISSUED_DT>=DATE '${ISSUED_SINCE}' AND B1_PER_GROUP='Building' AND (B1_PER_CATEGORY='New Structure' OR B1_PER_SUB_TYPE='Demolition')`,
    outFields: COLUMNS,
    shapes: true,
  });
  return projectsIn(columbus, rows.flatMap(({ attributes, geometry }) => toFiling(attributes, geometry) ?? []));
}
