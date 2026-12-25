import { boundsAround } from "@/lib/geo";
import { centerOf, findInLayer, quoted } from "../united-kingdom/arcgis";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { ADDRESSES } from "./open-data";

const COLUMNS = ["street_number", "full_street_name", "mailing_neighborhood", "map_par_id"] as const;
type Row = Record<(typeof COLUMNS)[number], string | null>;

async function fetchListed(params: Record<string, string>): Promise<Listed[]> {
  // Every apartment has an entry of its own.
  const found = await findInLayer<Row>(ADDRESSES, COLUMNS, { resultRecordCount: "1000", ...params });
  return found.flatMap(({ attributes: { street_number, full_street_name, mailing_neighborhood, map_par_id }, geometry }) => {
    const spot = centerOf(geometry);
    if (!spot || !street_number || !full_street_name) return [];
    return [{
      number: street_number,
      street: full_street_name,
      district: mailing_neighborhood ?? undefined,
      lotId: map_par_id ?? undefined,
      ...spot,
    }];
  });
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "Boston",
  find: ({ houseNumber, names }) =>
    fetchListed({
      where: `street_number_sort=${houseNumber} AND (${names.map((name) => `UPPER(street_body) LIKE ${quoted(`${name}%`)}`).join(" OR ")})`,
    }),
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
