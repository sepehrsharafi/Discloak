import { SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { cookCounty, datasets, text } from "./open-data";

type Row = Partial<Record<"st_predir" | "st_name" | "st_postyp" | "st_posdir" | "pin", string>> & {
  add_number: string;
  the_geom?: { coordinates: [lon: number, lat: number] };
};

async function fetchListed(where: string, limit: number): Promise<Listed[]> {
  const select = "add_number,st_predir,st_name,st_postyp,st_posdir,pin,the_geom";
  const query = { select, where: `${where} and inc_muni = 'Chicago'`, limit };
  const rows = await cookCounty.fetchRows<Row>(datasets.addresses, query, SEARCH_TIMEOUT);
  return rows.flatMap(({ the_geom, ...row }) =>
    the_geom
      ? [{
          number: row.add_number,
          street: [row.st_predir, row.st_name, row.st_postyp, row.st_posdir].filter(Boolean).join(" "),
          lotId: row.pin,
          lat: the_geom.coordinates[1],
          lon: the_geom.coordinates[0],
        }]
      : [],
  );
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "Chicago",
  find: ({ houseNumber, names }) =>
    fetchListed(`add_number='${houseNumber}' and (${names.map((name) => `st_name like ${text(`${name}%`)}`).join(" or ")})`, 100),
  around: ({ lat, lon }) => fetchListed(`within_circle(the_geom, ${lat}, ${lon}, ${CLOSE_ENOUGH})`, 1000),
});
