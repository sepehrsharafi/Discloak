import { cacheLife } from "next/cache";
import type { CitySource, LatLon } from "../types";
import { findLobbying } from "./lobbying";
import { fetchPlaceAt, fetchPlaces } from "./places";
import { projectSourceUrl } from "./projects";

// A failed call throws, and a cached function that throws stores nothing. So an
// outage is never remembered as "no records found".

async function searchPlaces(query: string) {
  "use cache";
  cacheLife("days");
  return fetchPlaces(query);
}

async function placeAt(point: LatLon) {
  "use cache";
  cacheLife("days");
  return fetchPlaceAt(point);
}

export const torontoSource: CitySource = {
  projectSourceUrl,
  searchPlaces,
  placeAt,
  // Read from our own database, so there is nothing to cache.
  lobbying: async ({ address }) => findLobbying(address),
};
