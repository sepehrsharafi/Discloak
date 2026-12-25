import { boundsAround } from "@/lib/geo";
import { centerOf, findInLayer, quoted } from "../united-kingdom/arcgis";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { ADDRESSES } from "./open-data";

/** The list also has the suburbs that get their water from the city. */
const IN_SEATTLE = "CITY='SEATTLE'";

async function fetchListed(params: Record<string, string>): Promise<Listed[]> {
  const found = await findInLayer<{ MAF_ADDRESS: string | null }>(ADDRESSES, ["MAF_ADDRESS"], { resultRecordCount: "500", ...params });
  return found.flatMap(({ attributes, geometry }) => {
    const [, number, street] = attributes.MAF_ADDRESS?.match(/^(\d+)[A-Z]? (\S.*)$/) ?? [];
    const spot = centerOf(geometry);
    return spot && number ? [{ number, street, ...spot }] : [];
  });
}

/** An address is one text here, with or without a direction in front of the street. */
const spellings = (houseNumber: number, name: string) =>
  ["", "_ ", "__ "].map((direction) => `MAF_ADDRESS LIKE ${quoted(`${houseNumber} ${direction}${name}%`)}`);

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "Seattle",
  find: ({ houseNumber, names }) =>
    fetchListed({ where: `(${names.flatMap((name) => spellings(houseNumber, name)).join(" OR ")}) AND ${IN_SEATTLE}` }),
  around: (point) => {
    const { west, south, east, north } = boundsAround(point, CLOSE_ENOUGH);
    return fetchListed({
      where: IN_SEATTLE,
      geometry: [west, south, east, north].join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
    });
  },
});
