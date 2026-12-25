import { cacheLife } from "next/cache";
import type { CitySource, LatLon } from "../types";
import { communes, type Commune } from "./communes";
import { findLinkedBuildings, findOwner } from "./owners";
import { fetchPlaceAt, fetchPlaces } from "./places";

// A failed call throws, and a cached function that throws stores nothing. So an
// outage is never remembered as "no records found".

type CityId = Commune["id"];

async function searchPlaces(city: CityId, query: string) {
  "use cache";
  cacheLife("days");
  return fetchPlaces(communes[city], query);
}

async function placeAt(city: CityId, point: LatLon) {
  "use cache";
  cacheLife("days");
  return fetchPlaceAt(communes[city], point);
}

async function owner(city: CityId, lotId: string) {
  "use cache";
  cacheLife("days");
  return findOwner(communes[city], lotId);
}

async function linkedBuildings(city: CityId, lotId: string) {
  "use cache";
  cacheLife("days");
  return findLinkedBuildings(communes[city], lotId);
}

/** The lookups that work the same way in every French city. */
export const frenchSource = (city: CityId, projectSourceUrl: CitySource["projectSourceUrl"]): CitySource => ({
  projectSourceUrl,
  searchPlaces: (query) => searchPlaces(city, query),
  placeAt: (point) => placeAt(city, point),
  owner: (lotId) => owner(city, lotId),
  linkedBuildings: (lotId) => linkedBuildings(city, lotId),
});
