import { boundsAround } from "@/lib/geo";
import { centerOf, findInLayer, quoted } from "../united-kingdom/arcgis";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { ADDRESSES } from "./open-data";

const COLUMNS = ["ADDRESS", "PREFIX_DIRECTION", "STREET_NAME", "STREET_TYPE", "SUFFIX_DIRECTION"] as const;

async function fetchListed(params: Record<string, string>): Promise<Listed[]> {
  type Row = Partial<Record<(typeof COLUMNS)[number], string | number | null>>;
  const found = await findInLayer<Row>(ADDRESSES, COLUMNS, { resultRecordCount: "300", ...params });
  return found.flatMap(({ attributes: row, geometry }) => {
    const spot = centerOf(geometry);
    const street = [row.PREFIX_DIRECTION, row.STREET_NAME, row.STREET_TYPE, row.SUFFIX_DIRECTION].filter(Boolean).join(" ");
    return spot && row.ADDRESS && row.STREET_NAME ? [{ number: row.ADDRESS, street, ...spot }] : [];
  });
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "Austin",
  find: ({ houseNumber, names }) =>
    fetchListed({ where: `ADDRESS=${houseNumber} AND (${names.map((name) => `STREET_NAME LIKE ${quoted(`${name}%`)}`).join(" OR ")})` }),
  around: (point) => {
    const { west, south, east, north } = boundsAround(point, CLOSE_ENOUGH);
    return fetchListed({
      where: "1=1",
      geometry: [west, south, east, north].join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
    });
  },
});
