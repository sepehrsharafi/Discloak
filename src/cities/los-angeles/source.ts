import { cacheLife } from "next/cache";
import type { CitySource, LatLon } from "../types";
import { fetchLobbying } from "./lobbying";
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

async function lobbying(address: string) {
  "use cache";
  cacheLife("days");
  return fetchLobbying(address);
}

export const losAngelesSource: CitySource = { projectSourceUrl, searchPlaces, placeAt, lobbying: ({ address }) => lobbying(address) };
