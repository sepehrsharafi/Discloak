import type { LatLon, Place } from "../types";
import { fetchSql, text } from "../canada-east/ckan";
import { askAgain, SEARCH_TIMEOUT } from "../canada-east/ask-again";
import { searchTyped } from "../canada-east/typed-address";
import { boundsAround, distanceBetween } from "@/lib/geo";
import { type AddressRow, addressFromParts, matchTyped, nameWords } from "./addresses";
import { districtAt } from "./districts";

/** The city's own address list. One point can stand for a few numbers: 1200 to 1206. */
const ADDRESSES = `"fed5fd02-5535-458e-b13f-66e7a31a6d78"`;
const COLUMNS = `"ADDR_DE","GENERIQUE","LIEN","SPECIFIQUE","ORIENTATION","LONGITUDE","LATITUDE"`;
/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;
const SUGGESTIONS = 8;

type Row = AddressRow & { LONGITUDE: string; LATITUDE: string };

const fetchRows = (where: string, limit: number) =>
  askAgain(() => fetchSql<Row>(`SELECT ${COLUMNS} FROM ${ADDRESSES} WHERE ${where} LIMIT ${limit}`, SEARCH_TIMEOUT));

/** The list covers the whole island. Other towns, such as Westmount, are left out. */
async function toPlace(row: Row, number: string | number): Promise<Place | null> {
  const point = { lat: Number(row.LATITUDE), lon: Number(row.LONGITUDE) };
  const district = await districtAt(point);
  return district ? { label: addressFromParts(row, number), district, ...point } : null;
}

const WITHOUT_ACCENTS = `translate(upper("SPECIFIQUE"),'ÀÂÄÇÉÈÊËÎÏÔÖÙÛÜ','AAACEEEEIIOOUUU')`;

async function findAddresses(typed: string): Promise<Place[]> {
  const [, digits, rest] = typed.match(/^(\d{1,5})[a-z]?\s+(.+)/i) ?? [];
  const words = nameWords(rest ?? "");
  if (!digits || words.length === 0) return [];
  const number = Number(digits);
  const longest = words.toSorted((a, b) => b.length - a.length)[0];
  const rows = await fetchRows(
    `"ADDR_DE"::int <= ${number} AND "ADDR_A"::int >= ${number} AND ${WITHOUT_ACCENTS} LIKE ${text(`%${longest}%`)}`,
    100,
  );
  const places = await Promise.all(rows.map((row) => toPlace(row, number)));
  return places
    .filter((place) => place !== null)
    .map((place) => ({ place, match: matchTyped(place.label, rest) }))
    .filter(({ match }) => match > 0)
    .sort((a, b) => b.match - a.match || a.place.label.length - b.place.label.length)
    .map(({ place }) => place);
}

export const fetchPlaces = async (query: string) => (await searchTyped(query, findAddresses)).slice(0, SUGGESTIONS);

export async function fetchPlaceAt(point: LatLon): Promise<Place | null> {
  const { south, north, west, east } = boundsAround(point, CLOSE_ENOUGH);
  const rows = await fetchRows(
    `"LATITUDE"::float8 BETWEEN ${south} AND ${north} AND "LONGITUDE"::float8 BETWEEN ${west} AND ${east}`,
    500,
  );
  const distanceTo = (row: Row) => distanceBetween(point, { lat: Number(row.LATITUDE), lon: Number(row.LONGITUDE) });
  const [closest] = rows.sort((a, b) => distanceTo(a) - distanceTo(b));
  return closest && distanceTo(closest) <= CLOSE_ENOUGH ? toPlace(closest, closest.ADDR_DE) : null;
}
