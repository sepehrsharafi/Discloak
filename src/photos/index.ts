import { cacheLife } from "next/cache";
import { findCity } from "@/cities";
import type { LatLon } from "@/cities/types";
import { addressKey } from "./address-key";
import { knownBuildingPhoto } from "./known-buildings";
import { streetPhoto } from "./street-photos";
import type { BuildingPhoto } from "./types";

type Building = LatLon & { address: string };

/** Street photos that say exactly where and in which direction they were taken only exist here so far. */
const hasStreetPhotos = (city: string) => findCity(city)?.country === "France";

/**
 * A photo of exactly this building, or null. A photo of the neighbors or of the
 * street would be worse than none, so nothing is ever guessed.
 */
export async function buildingPhoto(city: string, building: Building): Promise<BuildingPhoto | null> {
  "use cache";
  cacheLife("weeks");
  const known = await knownBuildingPhoto(city, building);
  if (known) return known;
  // Without a house number, the coordinates only point at the street.
  return hasStreetPhotos(city) && addressKey(building.address) ? streetPhoto(city, building) : null;
}
