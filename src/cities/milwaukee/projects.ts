import { request } from "../canada-east/request";
import { day } from "../records";
import { readCsv } from "../san-diego/csv";
import type { LatLon, StoredProject } from "../types";
import { locateInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { isMinor, isProbablyDone, projectsIn, siteAddress } from "../united-states/permits";
import type { Filing } from "../united-states/sites";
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

export function toFiling(row: Row, spotOf: (address: string) => LatLon | undefined): Filing | null {
  const address = siteAddress(row.Address);
  const spot = address && spotOf(address);
  const permittedOn = day(row["Date Issued"]);
  if (!spot || !permittedOn || !isBuilding(row["Use of Building"])) return null;
  const homes = homesOf(row["Use of Building"]);
  return {
    keys: [address],
    project: {
      id: row["Record ID"],
      kind: "new_building",
      stage: isProbablyDone(permittedOn, homes) ? "finished" : "approved_to_build",
      address,
      district: "Milwaukee",
      homes,
      filedOn: day(row["Date Opened"]),
      permittedOn,
      lat: spot.lat,
      lon: spot.lon,
    },
  };
}

async function* fetchTable() {
  const response = await request(FILE, { timeout: 60_000 });
  // The rows end the way they did on old Macs.
  yield (await response.text()).replace(/\r\n?/g, "\n");
}

export async function downloadProjects(): Promise<StoredProject[]> {
  const wanted: Row[] = [];
  for await (const record of readCsv(fetchTable())) {
    const row = record as Row;
    if (!/New Construction/.test(row["Permit Type"]) || !isBuilding(row["Use of Building"])) continue;
    if (!isProbablyDone(day(row["Date Issued"]))) wanted.push(row);
  }
  const spotOf = await locateInLayer(addressLayers.milwaukee, wanted.flatMap((row) => siteAddress(row.Address) ?? []));
  return projectsIn(milwaukee, wanted.flatMap((row) => toFiling(row, spotOf) ?? []));
}
