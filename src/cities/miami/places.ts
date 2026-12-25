import { boundsAround } from "@/lib/geo";
import { centerOf, findInLayer, quoted } from "../united-kingdom/arcgis";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { ADDRESSES } from "./open-data";

/** The county's list covers all of its cities. */
const IN_MIAMI = "MUNIC_NAME='MIAMI'";

async function fetchListed(params: Record<string, string>): Promise<Listed[]> {
  type Row = { HSE_NUM: number; SNAME: string; FOLIO?: string };
  const found = await findInLayer<Row>(ADDRESSES, ["HSE_NUM", "SNAME", "FOLIO"], { resultRecordCount: "300", ...params });
  return found.flatMap(({ attributes: { HSE_NUM, SNAME, FOLIO }, geometry }) => {
    const spot = centerOf(geometry);
    return spot && HSE_NUM && SNAME ? [{ number: HSE_NUM, street: SNAME, lotId: FOLIO, ...spot }] : [];
  });
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "Miami",
  find: ({ houseNumber, names }) =>
    fetchListed({
      where: `HSE_NUM=${houseNumber} AND (${names.map((name) => `ST_NAME LIKE ${quoted(`${name}%`)}`).join(" OR ")}) AND ${IN_MIAMI}`,
    }),
  around: (point) => {
    const { west, south, east, north } = boundsAround(point, CLOSE_ENOUGH);
    return fetchListed({
      where: IN_MIAMI,
      geometry: [west, south, east, north].join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
    });
  },
});
