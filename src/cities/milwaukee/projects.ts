import { request } from "../shared/request";
import { day } from "../records";
import { parseCsv } from "../shared/csv";
import type { LatLon, StoredProject } from "../types";
import { locateInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { isMinor, isProbablyDone, projectsIn, siteAddress } from "../united-states/permits";
import { toFiling } from "../united-states/sites";
import { milwaukee } from ".";

const DATASET = "https://data.milwaukee.gov/dataset/buildingpermits";
const FILE =
  "https://data.milwaukee.gov/dataset/9bada2e0-fad5-4545-8674-1b2c8c4e9f2f/resource/828e9630-d7cb-42e4-960e-964eae916397/download/buildingpermits.csv";

type Row = Record<"Record ID" | "Permit Type" | "Address" | "Date Opened" | "Date Issued" | "Use of Building", string>;

/** The city only publishes one long table, without a page for each permit. */
export const projectSourceUrl = () => DATASET;

/** Whoever fills in the form writes what they like: "One-family dwelling", "R-2", "Detached garage", "E". */
const NOT_A_BUILDING = /garage|shed|carport|gazebo|deck|parking|classroom|pool|fence|playground|pavilion|shelter|\bother\b|^U$|^storage$/i;

export const isBuilding = (use: string) => Boolean(use.trim()) && !NOT_A_BUILDING.test(use) && !isMinor(use);

export function homesOf(use: string) {
  if (/^(?:one|single)[- ]family/i.test(use)) return 1;
  return /^(?:two[- ]family|duplex)/i.test(use) ? 2 : undefined;
}

export function readPermit(row: Row, spotOf: (address: string) => LatLon | undefined) {
  const permittedOn = day(row["Date Issued"]);
  const address = siteAddress(row.Address);
  const homes = homesOf(row["Use of Building"]);
  if (!permittedOn || !address) return null;
  return toFiling({
    id: row["Record ID"],
    kind: isBuilding(row["Use of Building"]) ? "new_building" : null,
    stage: isProbablyDone(permittedOn, homes) ? "finished" : "approved_to_build",
    address,
    spot: spotOf(address),
    district: "Milwaukee",
    homes,
    filedOn: day(row["Date Opened"]),
    permittedOn,
  });
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const response = await request(FILE, { timeout: 60_000 });
  // The rows end the way they did on old Macs.
  const rows = parseCsv((await response.text()).replace(/\r\n?/g, "\n")) as Row[];
  const wanted = rows.filter(
    (row) => /New Construction/.test(row["Permit Type"]) && isBuilding(row["Use of Building"]) && !isProbablyDone(day(row["Date Issued"])),
  );
  const spotOf = await locateInLayer(addressLayers.milwaukee, wanted.flatMap((row) => siteAddress(row.Address) ?? []));
  return projectsIn(milwaukee, wanted.flatMap((row) => readPermit(row, spotOf) ?? []));
}
