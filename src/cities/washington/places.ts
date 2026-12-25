import { boundsAround } from "@/lib/geo";
import { centerOf, findInLayer, quoted } from "../united-kingdom/arcgis";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { ADDRESSES, lotIdOf } from "./open-data";

const ACTIVE = "STATUS='ACTIVE'";

async function fetchListed(params: Record<string, string>): Promise<Listed[]> {
  const found = await findInLayer<{ ADDRESS: string | null; SSL: string | null }>(ADDRESSES, ["ADDRESS", "SSL"], {
    resultRecordCount: "300",
    ...params,
  });
  return found.flatMap(({ attributes: { ADDRESS, SSL }, geometry }) => {
    const [, number, street] = ADDRESS?.match(/^(\d+)[A-Z]? (\S.*)$/) ?? [];
    const spot = centerOf(geometry);
    return spot && number ? [{ number, street, lotId: lotIdOf(SSL), ...spot }] : [];
  });
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "Washington",
  find: ({ houseNumber, names }) =>
    fetchListed({
      where: `ADDRESS_NUMBER=${houseNumber} AND (${names.map((name) => `STREET_NAME LIKE ${quoted(`${name}%`)}`).join(" OR ")}) AND ${ACTIVE}`,
    }),
  around: (point) => {
    const { west, south, east, north } = boundsAround(point, CLOSE_ENOUGH);
    return fetchListed({
      where: ACTIVE,
      geometry: [west, south, east, north].join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
    });
  },
});
