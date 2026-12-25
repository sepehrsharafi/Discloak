import { monthsAgo, roundedPoint } from "../records";
import type { ProjectKind, Stage, StoredProject } from "../types";
import { centerOf, downloadLayer, quoted, recordPage, type Shape } from "../united-kingdom/arcgis";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { dayOfTime, isMinor, isProbablyDone, isWholeDemolition, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { nashville } from ".";

const NASHVILLE = "https://services2.arcgis.com/HdTo6HJqh92wn4D8/arcgis/rest/services";
/** The last three years. */
const ISSUED = `${NASHVILLE}/Building_Permits_Issued_2/FeatureServer/0`;
/** Whatever has no permit yet. */
const APPLICATIONS = `${NASHVILLE}/Building_Permit_Applications_Feature_Layer_view/FeatureServer/0`;

const MONTHS_PROPOSED_SHOWN = 36;

/** The tables also name applicants. They are never asked for. */
const LINKED_COLUMNS = [
  "Permit__", "Permit_Type_Description", "Permit_Subtype_Description", "Date_Entered", "Date_Issued", "Address", "City", "ZIP",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "Purpose"] as const;

type Row = {
  Permit__: string;
  Permit_Type_Description: string;
  Permit_Subtype_Description: string | null;
  Date_Entered: number | null;
  Date_Issued: number | null;
  Address: string | null;
  Purpose: string | null;
};

/** Applications move to the other table once they have a permit, so the stage says where to look. */
export const projectSourceUrl = ({ id, stage }: Pick<StoredProject, "id" | "stage">) =>
  recordPage(stage === "proposed" ? APPLICATIONS : ISSUED, `Permit__=${quoted(id)}`, LINKED_COLUMNS);

const NOT_A_BUILDING =
  /accessory structure|sales office|food truck|mobile food|parking|fuel storage|pump|water\/sewer|tower|stadiums|temporary|tent|sign/i;

export function kindOf(row: Pick<Row, "Permit_Type_Description" | "Permit_Subtype_Description" | "Purpose">): ProjectKind | null {
  const [type, use, work] = [row.Permit_Type_Description, row.Permit_Subtype_Description ?? "", row.Purpose ?? ""];
  if (/demolition/i.test(type)) return /accessory/i.test(use) || !isWholeDemolition(work) ? null : "demolition";
  return NOT_A_BUILDING.test(use) || (/commercial/i.test(type) && isMinor(work)) ? null : "new_building";
}

export function homesOf(row: Pick<Row, "Permit_Subtype_Description" | "Purpose">) {
  const use = row.Permit_Subtype_Description ?? "";
  if (/^(?:single family|detached accessory dwelling)/i.test(use)) return 1;
  if (/^duplex/i.test(use)) return 2;
  return /multifamily|mixed/i.test(use) ? homesIn(row.Purpose ?? "") : undefined;
}

export function toFiling(row: Row, shape?: Shape): Filing | null {
  const kind = kindOf(row);
  // "4420 A PROVIDENCE HTS" is number 4420A.
  const address = siteAddress(row.Address?.replace(/^(\d+) ([A-DF-MO-RT-VX-Z]) (?!(?:ST|AVE)\b)/, "$1$2 "));
  const spot = centerOf(shape);
  const [filedOn, permittedOn] = [dayOfTime(row.Date_Entered), dayOfTime(row.Date_Issued)];
  if (!kind || !address || !spot || (!permittedOn && (filedOn ?? "") < monthsAgo(MONTHS_PROPOSED_SHOWN))) return null;
  const homes = kind === "new_building" ? homesOf(row) : undefined;
  const stage = (): Stage => {
    if (!permittedOn) return "proposed";
    return isProbablyDone(permittedOn, homes) ? "finished" : "approved_to_build";
  };
  return {
    keys: [address],
    project: {
      id: row.Permit__,
      kind,
      stage: stage(),
      address,
      district: "Nashville",
      floors: kind === "new_building" ? floorsIn(row.Purpose ?? "") : undefined,
      homes,
      filedOn,
      permittedOn,
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const where =
    "Permit_Type_Description IN ('Building Residential - New','Building Residential New Storm Damage','Building Commercial - New'," +
    "'Building Commercial - Shell','Building Demolition Permit','Building Demolition Storm Damage')";
  const layers = await Promise.all([ISSUED, APPLICATIONS].map((layer) => downloadLayer<Row>(layer, { where, outFields: COLUMNS, shapes: true })));
  return projectsIn(nashville, layers.flat().flatMap(({ attributes, geometry }) => toFiling(attributes, geometry) ?? []));
}
