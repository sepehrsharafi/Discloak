import { cacheLife } from "next/cache";
import type { CitySource, LatLon } from "../types";
import { fetchPlaceAt, fetchPlaces } from "./places";
import { projectSourceUrl } from "./projects";

// A failed call throws, and a cached function that throws stores nothing. So an
// outage is never remembered as "no address found".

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

export const nottinghamSource: CitySource = { projectSourceUrl, searchPlaces, placeAt };
