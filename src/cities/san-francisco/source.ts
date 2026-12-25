import { cacheLife } from "next/cache";
import type { CitySource, LatLon } from "../types";
import { fetchPlaceAt, fetchPlaces } from "./places";
import { projectSourceUrl } from "./projects";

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

export const sanFranciscoSource: CitySource = { projectSourceUrl, searchPlaces, placeAt };
