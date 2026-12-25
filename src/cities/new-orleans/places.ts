import { SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { datasets, newOrleans, text } from "./open-data";

type Row = { addrnum?: string; fullname?: string; the_geom?: { coordinates: [lon: number, lat: number] } };

async function fetchListed(where: string, limit: number): Promise<Listed[]> {
  const query = { select: "addrnum,fullname,the_geom", where, limit };
  const rows = await newOrleans.fetchRows<Row>(datasets.addresses, query, SEARCH_TIMEOUT);
  return rows.flatMap(({ addrnum, fullname, the_geom }) =>
    addrnum && fullname && the_geom
      ? [{ number: addrnum, street: fullname, lat: the_geom.coordinates[1], lon: the_geom.coordinates[0] }]
      : [],
  );
}

/** The street is one text here, with or without a direction in front: "S Rampart Street". */
const spellings = (name: string) =>
  ["", "_ ", "__ "].map((direction) => `upper(fullname) like ${text(`${direction}${name}%`)}`);

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "New Orleans",
  find: ({ houseNumber, names }) => fetchListed(`addrnum='${houseNumber}' and (${names.flatMap(spellings).join(" or ")})`, 100),
  around: ({ lat, lon }) => fetchListed(`within_circle(the_geom, ${lat}, ${lon}, ${CLOSE_ENOUGH})`, 1000),
});
