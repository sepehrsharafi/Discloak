import { monthsAgo, positive, roundedPoint } from "../records";
import type { LatLon, Stage, StoredProject } from "../types";
import { downloadLayer, quoted, recordPage } from "../united-kingdom/arcgis";
import { locateInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { floorsIn, homesIn } from "../united-states/descriptions";
import { dayOfTime, isMinor, isProbablyDone, pastDay, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { fortWorth } from ".";

const PERMITS =
  "https://services5.arcgis.com/3ddLCBXe1bRt7mzj/arcgis/rest/services/CFW_Open_Data_Development_Permits_View/FeatureServer/0";
/** Older permits have run out or are long finished. */
const FILED_SINCE = "2022-01-01";
const MONTHS_PROPOSED_SHOWN = 36;

/** The table also names owners and builders. They are never asked for. */
const LINKED_COLUMNS = [
  "Permit_No", "Permit_Type", "Permit_SubType", "Addr_No", "Direction", "Street_Name", "Street_Suffix", "Street_Suffix_Dir",
  "File_Date", "Current_Status", "Status_Date", "Use_Type", "Specific_Use", "Units",
] as const;
const COLUMNS = [...LINKED_COLUMNS, "B1_WORK_DESC", "Location_1"] as const;

type Row = {
  Permit_No: string;
  Permit_Type: string;
  Addr_No: number | null;
  Direction: string | null;
  Street_Name: string | null;
  Street_Suffix: string | null;
  Street_Suffix_Dir: string | null;
  File_Date: number | null;
  Current_Status: string | null;
  Status_Date: number | null;
  Use_Type: string | null;
  Specific_Use: string | null;
  Units: string | null;
  B1_WORK_DESC: string | null;
  /** "(32.7302, -97.3695)", but only on one permit in seven. */
  Location_1: string | null;
};

export const projectSourceUrl = ({ id }: Pick<StoredProject, "id">) =>
  recordPage(PERMITS, `Permit_No=${quoted(id)}`, LINKED_COLUMNS);

export function stageOf(
  { Current_Status: status, File_Date }: Pick<Row, "Current_Status" | "File_Date">,
  tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN),
): Stage | null {
  if (!status || /expired|void|withdrawn|closed|denied/i.test(status)) return null;
  if (/^finaled/i.test(status)) return "finished";
  if (/^issued/i.test(status)) return "approved_to_build";
  if ((dayOfTime(File_Date) ?? "") < tooOld) return null;
  return /approv/i.test(status) ? "plans_approved" : "proposed";
}

const NOT_A_BUILDING = /recreation|trailer|amenity|wrecking yard|concrete batch|retaining|shade|carport|dumpster|storage shed|pool|fence/i;

export const isBuilding = (row: Pick<Row, "Use_Type" | "Specific_Use" | "B1_WORK_DESC">) =>
  !NOT_A_BUILDING.test(`${row.Use_Type} ${row.Specific_Use}`) && !isMinor(row.B1_WORK_DESC ?? "");

export function homesOf(row: Pick<Row, "Permit_Type" | "Units" | "B1_WORK_DESC">) {
  const described = homesIn(row.B1_WORK_DESC ?? "");
  // Shops and offices have one unit in the records too.
  return row.Permit_Type.startsWith("Residential") ? (positive(row.Units) ?? described) : (described ?? (Number(row.Units) > 1 ? positive(row.Units) : undefined));
}

export function spotIn({ Location_1 }: Pick<Row, "Location_1">): LatLon | undefined {
  const [, lat, lon] = Location_1?.match(/^\((-?[\d.]+), (-?[\d.]+)\)$/) ?? [];
  return lat ? roundedPoint(Number(lat), Number(lon)) : undefined;
}

export function toFiling(row: Row, spotOf: (address: string) => LatLon | undefined): Filing | null {
  const stage = stageOf(row);
  const address = addressOf(row);
  const spot = address && (spotIn(row) ?? spotOf(address));
  if (!stage || !spot || !isBuilding(row)) return null;
  return {
    keys: [address],
    project: {
      id: row.Permit_No,
      kind: "new_building",
      stage,
      address,
      district: "Fort Worth",
      floors: floorsIn(row.B1_WORK_DESC ?? ""),
      homes: homesOf(row),
      filedOn: dayOfTime(row.File_Date),
      // The records only have the day of the latest status.
      permittedOn: stage === "approved_to_build" ? pastDay(dayOfTime(row.Status_Date)) : undefined,
      lat: spot.lat,
      lon: spot.lon,
    },
  };
}

/** Until a street has a name, permits are filed under "FOR REVIEW ONLY WAY". */
const addressOf = (row: Row) =>
  /REVIEW ONLY/.test(row.Street_Name ?? "")
    ? null
    : siteAddress([row.Addr_No, row.Direction, row.Street_Name, row.Street_Suffix, row.Street_Suffix_Dir].filter(Boolean).join(" "));

/** Nobody has to look for a house that was permitted years ago. */
const isStillToCome = (row: Row) =>
  !/^issued/i.test(row.Current_Status ?? "") || !isProbablyDone(dayOfTime(row.Status_Date), row.Permit_Type.startsWith("Residential") ? 1 : undefined);

export async function downloadProjects(): Promise<StoredProject[]> {
  const rows = (
    await downloadLayer<Row>(PERMITS, {
      where:
        `Permit_Type IN ('Residential Building Permit','Commercial Building Permit') AND Permit_SubType='New' AND ` +
        `File_Date>=DATE '${FILED_SINCE}' AND Current_Status NOT IN ('Finaled','Expired','Void','Withdrawn')`,
      outFields: COLUMNS,
    })
  )
    .map(({ attributes }) => attributes)
    .filter(isStillToCome);
  const withoutSpot = rows.filter((row) => !spotIn(row)).flatMap((row) => addressOf(row) ?? []);
  const spotOf = await locateInLayer(addressLayers["fort-worth"], withoutSpot);
  return projectsIn(fortWorth, rows.flatMap((row) => toFiling(row, spotOf) ?? []));
}
