import { cacheLife } from "next/cache";
import type { City, LatLon } from "@/cities/types";
import { searchStreets } from "@/cities/united-kingdom/photon";
import { properAddress } from "@/cities/united-states/addresses";
import { contains, distanceBetween } from "@/lib/geo";
import type { Street } from "./street-index";
import { isLoose, streetWords } from "./street-words";

/**
 * Where a house may still be known when the city's own list lacks it. Those
 * lists have gaps: new homes, back entrances, whole estates.
 */

const CENSUS = "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress";
/** Someone is waiting, and there is the street to fall back on. */
const PATIENCE = 4_000;
/** Meters. Farther from the middle of the street, it is one with the same name in another town. */
const SAME_STREET = 25_000;

const STATES: Record<string, string> = {
  "new-york": "NY", "los-angeles": "CA", "san-francisco": "CA", "san-diego": "CA", chicago: "IL", boston: "MA", miami: "FL",
  seattle: "WA", philadelphia: "PA", washington: "DC", austin: "TX", dallas: "TX", "fort-worth": "TX", "san-antonio": "TX",
  arlington: "TX", denver: "CO", nashville: "TN", columbus: "OH", cleveland: "OH", cincinnati: "OH", "las-vegas": "NV",
  raleigh: "NC", minneapolis: "MN", mesa: "AZ", "new-orleans": "LA", pittsburgh: "PA", milwaukee: "WI", "san-jose": "CA",
  orlando: "FL", norfolk: "VA", buffalo: "NY",
};

export type House = LatLon & { label: string };

const telling = (street: string) => streetWords(street).filter((word) => !isLoose(word)).sort().join(" ");

/** The same name. Whether it is the east or the west end, one source says and another does not. */
export function isSameStreet(a: string, b: string) {
  return telling(a) === telling(b) && (telling(a) !== "" || streetWords(a).join(" ") === streetWords(b).join(" "));
}

/** The addresses of OpenStreetMap, which people have seen with their own eyes. */
async function fromMap(city: City, number: string, street: Street): Promise<House[]> {
  const spots = await searchStreets(`${number} ${street.name}`, city.bounds);
  return spots.flatMap((spot) =>
    spot.number?.toUpperCase() === number && isSameStreet(spot.street, street.name)
      ? [{ label: `${spot.number} ${spot.street}`, lat: spot.lat, lon: spot.lon }]
      : [],
  );
}

/** The census knows the numbers at both ends of every block in the country, and works out where a house has to be. */
async function fromCensus(city: City, number: string, street: Street): Promise<House[]> {
  const state = STATES[city.id];
  if (!state) return [];
  const town = city.id === "new-york" ? street.district : city.name;
  const params = new URLSearchParams({
    address: `${number} ${street.name}, ${town}, ${state}`, benchmark: "Public_AR_Current", format: "json",
  });
  const response = await fetch(`${CENSUS}?${params}`, { signal: AbortSignal.timeout(PATIENCE) });
  if (!response.ok) throw new Error(`The census answered ${response.status}`);
  type Match = { matchedAddress: string; coordinates: { x: number; y: number } };
  const { result } = (await response.json()) as { result: { addressMatches: Match[] } };
  return result.addressMatches.flatMap(({ matchedAddress, coordinates }) => {
    const [, found, line] = matchedAddress.split(",")[0].match(/^(\S+) (.+)$/) ?? [];
    return found === number && isSameStreet(line, street.name)
      ? [{ label: properAddress(number, line), lat: coordinates.y, lon: coordinates.x }]
      : [];
  });
}

export async function findElsewhere(city: City, number: string, street: Street): Promise<House[]> {
  "use cache";
  cacheLife("days");
  const answers = await Promise.allSettled([fromMap(city, number, street), fromCensus(city, number, street)]);
  const [seen, workedOut] = answers.map((answer) => (answer.status === "fulfilled" ? answer.value : []));
  const houses = (seen.length > 0 ? seen : workedOut).filter(
    (house) => contains(city.bounds, house) && distanceBetween(house, street) < SAME_STREET,
  );
  // Throwing keeps an outage from being remembered as "not there".
  if (houses.length === 0 && answers.some(({ status }) => status === "rejected")) throw new Error("A second address source is not answering");
  return houses;
}
