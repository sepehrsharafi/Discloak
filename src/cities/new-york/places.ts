import type { LatLon, Place } from "../types";
import { distanceBetween } from "@/lib/geo";
import { addressOfLine, splitLine } from "./addresses";
import { buildingAt, commonAddress, doorsOf, type Lot, lotAt, lotById, realBuilding } from "./lot-map";
import { boroughOf } from "./lots";
import { normalizeStreet } from "./streets";

const GEOSEARCH = "https://geosearch.planninglabs.nyc/v2";
/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;
/** Square feet. Below this, a lot holds one house, and the land records have its address right. */
const LARGE_LOT = 5_000;

type Feature = {
  geometry: { coordinates: [number, number] };
  properties: { name: string; borough?: string; addendum?: { pad?: { bbl?: string; bin?: string } } };
};

/* ---------- Search ---------- */

const UNIT_WORD = "(?:apartment|apt|unit|suite|ste|floor|flr|fl|room|rm|penthouse|ph)\\b\\.?";
const UNIT_NUMBER = "#?\\s*(?:[\\w-]*\\d[\\w-]*|[a-z]\\b)";
const UNIT_IN_FRONT = new RegExp(`^\\s*(?:${UNIT_WORD}\\s*${UNIT_NUMBER}|#\\s*[\\w-]+)[\\s,]+(?=\\d)`, "i");
/** Behind the street: "apt 3", "#4B", "3rd floor", and "apt" alone while someone is still typing. */
const UNIT_BEHIND = new RegExp(
  `[\\s,]+(?:${UNIT_WORD}(?:\\s*${UNIT_NUMBER})?|\\d+(?:st|nd|rd|th)?\\s+(?:floor|flr|fl)\\b\\.?|#\\s*[\\w-]*)(?=[\\s,]|$)`,
  "gi",
);

/** The query without an apartment or a suite, which the address search does not know. */
export function withoutUnit(query: string) {
  const address = query.replace(UNIT_IN_FRONT, "").trim();
  // A house number and a street come first: "300 fl" is on its way to Flatbush Avenue.
  const [start] = address.match(/^\S+[\s,]+\S+/) ?? [address];
  return (start + address.slice(start.length).replace(UNIT_BEHIND, "")).trim();
}

function spellingOf(name: string) {
  const { houseNumber = "", street } = splitLine(name);
  return { houseNumber: houseNumber.toUpperCase(), street: normalizeStreet(street).replace(/^THE /, "") };
}

/** "BWAY" is what is left of "BROADWAY": the same letters in the same order, but fewer. */
function shortens(short: string, long: string) {
  let at = 0;
  for (const letter of long) if (letter === short[at]) at++;
  return at === short.length && short.length < long.length;
}

/**
 * The search knows several spellings of one address: "2 B'WAY" and "2 BROADWAY",
 * "1 CENTER STREET" and "1 CENTRE STREET". This keeps the one people write.
 */
export function oneSpellingEach<Item extends { name: string; lotId?: string }>(items: Item[], query: string): Item[] {
  const words = new Set(normalizeStreet(query).split(" "));
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const { houseNumber, street } = spellingOf(item.name);
    const key = `${item.lotId} ${houseNumber || street}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()].map((group) => {
    const streets = group.map((item) => spellingOf(item.name).street);
    const full = group.filter((_, index) => !streets.some((other) => shortens(streets[index], other)));
    const typed = ({ name }: Item) => spellingOf(name).street.split(" ").filter((word) => words.has(word)).length;
    const odd = ({ name }: Item) => Number(/['’]/.test(name));
    return full.sort((a, b) => typed(b) - typed(a) || odd(a) - odd(b))[0];
  });
}

async function askGeosearch(endpoint: string, params: Record<string, string>) {
  const response = await fetch(`${GEOSEARCH}/${endpoint}?${new URLSearchParams(params)}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Address search answered ${response.status}`);
  const { features } = (await response.json()) as { features: Feature[] };
  return features.map(({ geometry, properties }) => ({
    name: properties.name,
    district: properties.borough ?? "",
    lat: geometry.coordinates[1],
    lon: geometry.coordinates[0],
    lotId: properties.addendum?.pad?.bbl,
    building: realBuilding(properties.addendum?.pad?.bin),
  }));
}

type Found = Awaited<ReturnType<typeof askGeosearch>>[number];
const toPlace = ({ name, district, lat, lon, lotId }: Found): Place => ({ label: addressOfLine(name), district, lat, lon, lotId });

export async function fetchPlaces(query: string) {
  const text = withoutUnit(query);
  // Twice the usual number, because many of them are the same address.
  return oneSpellingEach(await askGeosearch("autocomplete", { text, size: "20" }), text).map(toPlace);
}

/** The best match for a whole address, for records that come without a location. */
export async function findSpot(text: string) {
  const [best] = await askGeosearch("search", { text, size: "1" });
  return best;
}

/* ---------- A click on the map ---------- */

async function placeOfLot(lot: Lot, building: number | null, clicked: LatLon & { name?: string }): Promise<Place | null> {
  const doors = building && (lot.squareFeet > LARGE_LOT || !lot.address) ? await doorsOf(building) : [];
  const label = commonAddress(lot, doors, clicked.name);
  if (!label) return null;
  // The middle of a large lot can be far from the building that was meant.
  const { lat, lon } = distanceBetween(clicked, lot) <= CLOSE_ENOUGH ? lot : clicked;
  return { label, district: boroughOf(lot.id), lat, lon, lotId: lot.id };
}

/** The address of the lot under a click. In a street or a park, that of the closest door, if there is one close by. */
export async function fetchPlaceAt(point: LatLon): Promise<Place | null> {
  const [lot, building] = await Promise.all([lotAt(point), buildingAt(point)]);
  if (lot && (building || distanceBetween(point, lot) <= CLOSE_ENOUGH)) {
    const place = await placeOfLot(lot, building, point);
    if (place) return place;
  }
  const [nearest] = await askGeosearch("reverse", { "point.lat": String(point.lat), "point.lon": String(point.lon), size: "1" });
  if (!nearest || distanceBetween(point, nearest) > CLOSE_ENOUGH) return null;
  // Someone who clicks in a park does not mean the house across the street.
  if (lot && nearest.lotId !== lot.id) return null;
  const itsLot = nearest.lotId ? await lotById(nearest.lotId) : null;
  return (itsLot && (await placeOfLot(itsLot, nearest.building, nearest))) ?? toPlace(nearest);
}
