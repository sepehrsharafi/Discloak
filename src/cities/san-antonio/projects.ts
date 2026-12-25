import { fetchRecords, recordUrl } from "../canada-east/ckan";
import { day, monthsAgo, roundedPoint } from "../records";
import type { LatLon, ProjectKind, Stage, StoredProject } from "../types";
import { locateInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { homesIn } from "../united-states/descriptions";
import { isMinor, isNewBuilding, isProbablyDone, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
import { sanAntonio } from ".";

const TABLES = {
  issuedUntil2024: "c22b1ef2-dcf8-4d77-be1a-ee3638092aab",
  issued: "c21106f9-3ef5-4f3a-8604-f992b4db7512",
  applications: "fbb7202e-c6c1-475b-849e-c5c2cfb65833",
};
const MONTHS_PROPOSED_SHOWN = 12;

/** The tables also name contacts, and people in the names of projects. */
const LINKED_COLUMNS = ["PERMIT #", "PERMIT TYPE", "WORK TYPE", "ADDRESS", "DATE SUBMITTED", "DATE ISSUED", "AREA (SF)"] as const;
const COLUMNS = [...LINKED_COLUMNS, "PROJECT NAME", "X_COORD", "Y_COORD"] as const;

type Row = Partial<Record<(typeof COLUMNS)[number], string | number | null>> & { "PERMIT #": string; "PERMIT TYPE": string };

const HOUSES = "Res New Building Permit";
const LARGER = "Comm New Building Permit";
const DEMOLITION = "Demolition Permit";
const HOUSE_APPLICATION = "Res Building Application";
const LARGER_APPLICATION = "Commercial Project Application";

export function projectSourceUrl({ id, permittedOn }: Pick<StoredProject, "id" | "permittedOn">) {
  const issued = (permittedOn ?? "") < "2025" ? TABLES.issuedUntil2024 : TABLES.issued;
  return recordUrl("sanAntonio", permittedOn ? issued : TABLES.applications, { "PERMIT #": id }, LINKED_COLUMNS);
}

export function kindOf(row: Pick<Row, "PERMIT TYPE" | "PROJECT NAME">): ProjectKind | null {
  const name = String(row["PROJECT NAME"] ?? "");
  switch (row["PERMIT TYPE"]) {
    case DEMOLITION: return /interior|partial|garage|shed|accessory|pool/i.test(name) ? null : "demolition";
    case LARGER: return isMinor(name) || /\bPAV\b|trellis/i.test(name) ? null : "new_building";
    case LARGER_APPLICATION: return isNewBuilding(name) ? "new_building" : null;
    // Additions and repairs have applications of their own.
    default: return isMinor(name) ? null : "new_building";
  }
}

export function stageOf(row: Pick<Row, "PERMIT TYPE" | "DATE ISSUED" | "DATE SUBMITTED">, tooOld = monthsAgo(MONTHS_PROPOSED_SHOWN)): Stage | null {
  const issued = day(row["DATE ISSUED"]?.toString());
  if (/application/i.test(row["PERMIT TYPE"])) return String(row["DATE SUBMITTED"] ?? "") >= tooOld ? "proposed" : null;
  if (!issued) return null;
  return isProbablyDone(issued, row["PERMIT TYPE"] === HOUSES ? 1 : undefined) ? "finished" : "approved_to_build";
}

/** Some rows have degrees, others feet from a corner of Texas. */
export function spotIn(row: Pick<Row, "X_COORD" | "Y_COORD">): LatLon | undefined {
  const [lon, lat] = [Number(row.X_COORD), Number(row.Y_COORD)];
  return lon < -90 && lat > 20 && lat < 40 ? { lat, lon } : undefined;
}

export function toFiling(row: Row, spotOf: (address: string) => LatLon | undefined): Filing | null {
  const kind = kindOf(row);
  const stage = stageOf(row);
  const address = siteAddress(row.ADDRESS?.toString());
  const spot = address && (spotIn(row) ?? spotOf(address));
  if (!kind || !stage || !spot) return null;
  return {
    keys: [address],
    project: {
      id: row["PERMIT #"],
      kind,
      stage,
      address,
      district: "San Antonio",
      homes: kind === "new_building" ? homesIn(String(row["PROJECT NAME"] ?? "")) : undefined,
      filedOn: day(row["DATE SUBMITTED"]?.toString()),
      permittedOn: stage === "proposed" ? undefined : day(row["DATE ISSUED"]?.toString()),
      ...roundedPoint(spot.lat, spot.lon),
    },
  };
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const download = (table: string, types: string[]) =>
    fetchRecords<Row>("sanAntonio", table, { fields: COLUMNS, filters: { "PERMIT TYPE": types } });
  const permits = [HOUSES, LARGER, DEMOLITION];
  const rows = (
    await Promise.all([
      download(TABLES.issuedUntil2024, permits),
      download(TABLES.issued, permits),
      download(TABLES.applications, [HOUSE_APPLICATION, LARGER_APPLICATION]),
    ])
  ).flat().filter((row) => stageOf(row));
  const withoutSpot = rows.filter((row) => !spotIn(row)).flatMap((row) => siteAddress(row.ADDRESS?.toString()) ?? []);
  const spotOf = await locateInLayer(addressLayers["san-antonio"], withoutSpot);
  return projectsIn(sanAntonio, rows.flatMap((row) => toFiling(row, spotOf) ?? []));
}
