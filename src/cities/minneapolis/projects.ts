import { positive, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, quoted, recordPage, type Shape } from "../united-kingdom/arcgis";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { dayOfTime, isMinor, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { minneapolis } from ".";

const PERMITS = "https://services.arcgis.com/afSMGVsC7QlRK1kZ/arcgis/rest/services/CCS_Permits/FeatureServer/0";
/** Older permits have run out or are long finished. */
const ISSUED_SINCE = "2022-01-01";
const MAJOR_CONVERSION_HOMES = 5;

/** The table also names applicants, and people in its comments. */
const LINKED_COLUMNS = [
  "permitNumber", "permitType", "workType", "occupancyType", "status", "milestone", "Display", "Neighborhoods_Desc",
  "dwellingUnitsNew", "issueDate", "completeDate",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "comments"] as const;

type Row = {
  permitNumber: string;
  permitType: string;
  workType: string;
  occupancyType: string | null;
  status: string | null;
  Display: string | null;
  Neighborhoods_Desc: string | null;
  dwellingUnitsNew: string | null;
  issueDate: number | null;
  completeDate: number | null;
  comments: string | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) => recordPage(PERMITS, `permitNumber=${quoted(id)}`, LINKED_COLUMNS);

export function stageOf(row: Pick<Row, "status" | "issueDate" | "completeDate">): Stage | null {
  if (/expired|cancel|void|denied/i.test(row.status ?? "")) return null;
  if (row.completeDate || /^closed/i.test(row.status ?? "")) return "finished";
  return row.issueDate ? "approved_to_build" : null;
}

const HOMES: Record<string, number> = { SFD: 1, TH: 1, TFD: 2 };

export function kindOf(row: Pick<Row, "permitType" | "workType" | "occupancyType" | "comments" | "dwellingUnitsNew">): ProjectKind | null {
  if (/accessory/i.test(row.occupancyType ?? "")) return null;
  if (row.permitType === "Wrecking") return "demolition";
  if (row.workType === "New") return HOMES[row.occupancyType ?? ""] || !isMinor(row.comments ?? "") ? "new_building" : null;
  return Number(row.dwellingUnitsNew) >= MAJOR_CONVERSION_HOMES ? "conversion" : null;
}

export function toFiling(row: Row, shape?: Shape): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.Display);
  const spot = centerOf(shape);
  if (!kind || !stage || !address || !spot) return null;
  const work = row.comments ?? "";
  const isDemolition = kind === "demolition";
  // "NUMBER OF STORIES:   2"
  const floors = positive(work.match(/number of stories:\s*(\d{1,2})\b/i)?.[1]) ?? floorsIn(work);
  return {
    keys: [address],
    project: {
      id: row.permitNumber,
      kind,
      stage,
      address,
      district: "Minneapolis",
      floors: kind === "new_building" ? floors : undefined,
      homes: isDemolition ? undefined : (positive(row.dwellingUnitsNew) ?? HOMES[row.occupancyType ?? ""] ?? homesIn(work)),
      permittedOn: dayOfTime(row.issueDate),
      area: row.Neighborhoods_Desc ? [row.Neighborhoods_Desc] : undefined,
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = await downloadLayer<Row>(PERMITS, {
    where:
      `issueDate>=DATE '${ISSUED_SINCE}' AND ((permitType IN ('Res','Commercial') AND workType IN ('New','Conversion','Remodel')) ` +
      `OR permitType='Wrecking')`,
    outFields: COLUMNS,
    shapes: true,
  });
  return projectsIn(minneapolis, rows.flatMap(({ attributes, geometry }) => toFiling(attributes, geometry) ?? []));
}
