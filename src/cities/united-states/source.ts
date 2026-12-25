import { cacheLife } from "next/cache";
import type { CitySource, LatLon } from "../types";
import { places } from "./city-places";

// A failed call throws, and a cached function that throws stores nothing. So an
// outage is never remembered as "nothing there".

type CityId = keyof typeof places;

async function searchPlaces(city: CityId, query: string) {
  "use cache";
  cacheLife("days");
  return places[city].fetchPlaces(query);
}

async function placeAt(city: CityId, point: LatLon) {
  "use cache";
  cacheLife("days");
  return places[city].fetchPlaceAt(point);
}

/** The lookups of an American city that shares its permits and addresses, but not its owners. */
export const americanSource = (city: CityId, projectSourceUrl: CitySource["projectSourceUrl"]): CitySource => ({
  projectSourceUrl,
  searchPlaces: (query) => searchPlaces(city, query),
  placeAt: (point) => placeAt(city, point),
});
