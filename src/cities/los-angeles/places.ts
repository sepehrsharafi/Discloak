import { SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { boundsAround } from "@/lib/geo";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";
import { datasets, losAngeles, text } from "./open-data";

type Row = Partial<Record<"hse_frac_nbr" | "hse_dir_cd" | "str_nm" | "str_sfx_cd" | "str_sfx_dir_cd", string>> & {
  hse_nbr: string;
  lat: string;
  lon: string;
};

export async function fetchListed(where: string, limit: number): Promise<Listed[]> {
  const select = "hse_nbr,hse_frac_nbr,hse_dir_cd,str_nm,str_sfx_cd,str_sfx_dir_cd,lat,lon";
  const rows = await losAngeles.fetchRows<Row>(datasets.addresses, { select, where, limit }, SEARCH_TIMEOUT);
  return rows
    .filter((row) => !row.hse_frac_nbr)
    .map((row) => ({
      number: row.hse_nbr,
      street: [row.hse_dir_cd, row.str_nm, row.str_sfx_cd, row.str_sfx_dir_cd].filter(Boolean).join(" "),
      lat: Number(row.lat),
      lon: Number(row.lon),
    }));
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "Los Angeles",
  find: ({ houseNumber, names }) =>
    fetchListed(`hse_nbr=${houseNumber} and (${names.map((name) => `str_nm like ${text(`${name}%`)}`).join(" or ")})`, 100),
  around: (point) => {
    const { south, north, west, east } = boundsAround(point, CLOSE_ENOUGH);
    return fetchListed(`lat between ${south} and ${north} and lon between ${west} and ${east}`, 500);
  },
});
