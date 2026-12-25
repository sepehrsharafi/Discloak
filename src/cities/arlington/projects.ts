import { monthsAgo, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, recordPage, type Shape } from "../united-kingdom/arcgis";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { dayOfTime, isMinor, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { arlington } from ".";

const PROPERTY = "https://gis2.arlingtontx.gov/agsext2/rest/services/OpenData/OD_Property/MapServer";
/** The last two years. */
const ISSUED = `${PROPERTY}/1`;
/** Whatever has no permit yet. */
const APPLICATIONS = `${PROPERTY}/9`;
const MONTHS_PROPOSED_SHOWN = 36;

const LINKED_COLUMNS = ["FOLDERYEAR", "FOLDERSEQUENCE", "FOLDERTYPE", "STATUSDESC", "SUBDESC", "WORKDESC", "FOLDERNAME", "InDate"] as const;
const COLUMNS = [...LINKED_COLUMNS, "FOLDERCONDITION"] as const;

type Row = {
  FOLDERYEAR: string;
  FOLDERSEQUENCE: string;
  FOLDERTYPE: string;
  STATUSDESC: string | null;
  SUBDESC: string | null;
  WORKDESC: string | null;
  /** The address, in spite of its name. */
  FOLDERNAME: string | null;
  FOLDERCONDITION: string | null;
  InDate: number | null;
  /** Only once there is a permit. */
  ISSUEDATE?: number | null;
};

/** "26-100401": the year, and a number within it. */
export function projectSourceUrl({ id, stage }: Pick<StoredProject, "id" | "stage">) {
  const [year, number] = id.split("-");
  const layer = stage === "proposed" || stage === "plans_approved" ? APPLICATIONS : ISSUED;
  return recordPage(layer, `FOLDERYEAR='${year}' AND FOLDERSEQUENCE='${number}'`, LINKED_COLUMNS);
}

export function stageOf(row: Pick<Row, "STATUSDESC" | "ISSUEDATE" | "InDate">, tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN)): Stage | null {
  const status = row.STATUSDESC ?? "";
  if (/expired|void|denied|revoked|withdrawn|cancel/i.test(status)) return null;
  if (/finaled|TCO/i.test(status)) return "finished";
  if (row.ISSUEDATE) return "approved_to_build";
  if ((dayOfTime(row.InDate) ?? "") < tooOld) return null;
  return /approved/i.test(status) ? "plans_approved" : "proposed";
}

const NOT_A_BUILDING = /patio|gazebo|storage\/accy|accy building|carport|retaining|utility|pool|garage|fence|sign|deck/i;

export function kindOf(row: Pick<Row, "SUBDESC" | "WORKDESC" | "FOLDERCONDITION">): ProjectKind | null {
  if (NOT_A_BUILDING.test(row.SUBDESC ?? "")) return null;
  if (/^demolition/i.test(row.WORKDESC ?? "")) return "demolition";
  return isMinor(row.FOLDERCONDITION ?? "") && !/^single-family/i.test(row.SUBDESC ?? "") ? null : "new_building";
}

export function homesOf(row: Pick<Row, "SUBDESC" | "FOLDERCONDITION">) {
  if (/^single-family/i.test(row.SUBDESC ?? "")) return 1;
  if (/^(?:duplex|two-family)/i.test(row.SUBDESC ?? "")) return 2;
  return /residential|multi/i.test(row.SUBDESC ?? "") ? homesIn(row.FOLDERCONDITION ?? "") : undefined;
}

export function toFiling(row: Row, shape?: Shape): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.FOLDERNAME);
  const spot = centerOf(shape);
  if (!kind || !stage || !address || !spot) return null;
  const isNew = kind === "new_building";
  return {
    keys: [address],
    project: {
      id: `${row.FOLDERYEAR}-${row.FOLDERSEQUENCE}`,
      kind,
      stage,
      address,
      district: "Arlington",
      floors: isNew ? floorsIn(row.FOLDERCONDITION ?? "") : undefined,
      homes: isNew ? homesOf(row) : undefined,
      filedOn: dayOfTime(row.InDate),
      permittedOn: dayOfTime(row.ISSUEDATE),
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const where = "FOLDERTYPE IN ('RP','CP') AND WORKDESC IN ('New Construction','Demolition')";
  const layers = await Promise.all([
    downloadLayer<Row>(ISSUED, { where, outFields: [...COLUMNS, "ISSUEDATE"], shapes: true }),
    downloadLayer<Row>(APPLICATIONS, { where, outFields: COLUMNS, shapes: true }),
  ]);
  return projectsIn(arlington, layers.flat().flatMap(({ attributes, geometry }) => toFiling(attributes, geometry) ?? []));
}
