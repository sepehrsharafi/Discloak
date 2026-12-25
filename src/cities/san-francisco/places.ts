import { SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { datasets, sanFrancisco, text } from "./open-data";

type Row = { address_number: string; street_name: string; street_type?: string; latitude: string; longitude: string };

async function fetchListed(where: string, limit: number): Promise<Listed[]> {
  const select = "address_number,street_name,street_type,latitude,longitude";
  const rows = await sanFrancisco.fetchRows<Row>(datasets.addresses, { select, where, limit }, SEARCH_TIMEOUT);
  return rows.map((row) => ({
    number: row.address_number,
    street: [row.street_name, row.street_type].filter(Boolean).join(" "),
    lat: Number(row.latitude),
    lon: Number(row.longitude),
  }));
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "San Francisco",
  find: ({ houseNumber, names }) =>
    fetchListed(
      `address_number=${houseNumber} and (${names.map((name) => `street_name like ${text(`${name}%`)}`).join(" or ")})`,
      // Every apartment has an entry of its own.
      1000,
    ),
  around: ({ lat, lon }) => fetchListed(`within_circle(point, ${lat}, ${lon}, ${CLOSE_ENOUGH})`, 1000),
});
