import { cacheLife } from "next/cache";
import type { CitySource, LatLon } from "../types";
import { fetchLinkedBuildings, fetchOwner } from "./owners";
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

async function owner(lotId: string) {
  "use cache";
  cacheLife("days");
  return fetchOwner(lotId);
}

async function linkedBuildings(lotId: string) {
  "use cache";
  cacheLife("days");
  return fetchLinkedBuildings(lotId);
}

export const philadelphiaSource: CitySource = { projectSourceUrl, searchPlaces, placeAt, owner, linkedBuildings };
