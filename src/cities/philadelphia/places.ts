import { SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { fetchSql, text } from "./open-data";

type Row = { location: string; parcel_number: string; lat: number | null; lon: number | null };

/** Every property the city taxes, with one entry per apartment that is owned by itself. */
async function fetchListed(where: string, limit: number): Promise<Listed[]> {
  const rows = await fetchSql<Row>(
    `SELECT location, parcel_number, ST_Y(the_geom) AS lat, ST_X(the_geom) AS lon FROM opa_properties_public WHERE ${where} LIMIT ${limit}`,
    SEARCH_TIMEOUT,
  );
  return rows.flatMap(({ location, parcel_number, lat, lon }) => {
    const [, number, street] = location.match(/^(\d+(?:-\d+)?) (\S.*)$/) ?? [];
    return number && lat && lon ? [{ number, street, lotId: parcel_number, lat, lon }] : [];
  });
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "Philadelphia",
  find: ({ houseNumber, names }) =>
    fetchListed(`house_number='${houseNumber}' AND (${names.map((name) => `street_name LIKE ${text(`${name}%`)}`).join(" OR ")})`, 300),
  around: ({ lat, lon }) =>
    fetchListed(`ST_DWithin(the_geom::geography, ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography, ${CLOSE_ENOUGH})`, 1000),
});
