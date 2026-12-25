import { cacheLife } from "next/cache";
import type { CitySource, LatLon } from "../types";
import { fetchLinkedBuildings } from "./linked-buildings";
import { fetchLobbying } from "./lobbying";
import { lotIdFromNumber } from "./lots";
import { fetchOwner } from "./owners";
import { fetchPlaceAt, fetchPlaces } from "./places";
import { projectSourceUrl } from "./projects";

// A failed call throws, and a cached function that throws stores nothing. So an
// outage is never remembered as "no records found".

async function owner(lotId: string) {
  "use cache";
  cacheLife("days");
  return lotIdFromNumber(lotId) ? fetchOwner(lotId) : null;
}

async function linkedBuildings(lotId: string) {
  "use cache";
  cacheLife("days");
  return lotIdFromNumber(lotId) ? fetchLinkedBuildings(lotId) : null;
}

async function lobbying({ lotId, address }: { lotId?: string; address: string }) {
  "use cache";
  cacheLife("days");
  return lotId && lotIdFromNumber(lotId) ? fetchLobbying({ lotId, address }) : [];
}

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

export const newYorkSource: CitySource = {
  projectSourceUrl,
  searchPlaces,
  placeAt,
  owner,
  linkedBuildings,
  lobbying,
};
