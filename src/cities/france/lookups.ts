import type { LatLon } from "../types";
import { communes, type Commune } from "./communes";
import { findLinkedBuildings, findOwner } from "./owners";
import { placeAt, searchPlaces } from "./places";

/** The lookups that work the same way in every French city. */
export const frenchLookups = (city: Commune["id"]) => ({
  searchPlaces: (query: string) => searchPlaces(communes[city], query),
  placeAt: (point: LatLon) => placeAt(communes[city], point),
  owner: (lotId: string) => findOwner(communes[city], lotId),
  linkedBuildings: (lotId: string) => findLinkedBuildings(communes[city], lotId),
});
