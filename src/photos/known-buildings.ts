import type { LatLon } from "@/cities/types";
import { query } from "@/db";
import { distanceBetween } from "@/lib/geo";
import { addressKey } from "./address-key";
import type { BuildingPhoto } from "./types";

/** What `npm run photos` saves: buildings with a photo on Wikimedia Commons and a street address. */
export type KnownBuilding = LatLon & BuildingPhoto & { keys: string[] };

/** The same address can exist in two boroughs, and pins are sometimes a street off. */
const SAME_PLACE = 250;

/** A photo of the building at exactly this address. Being close by is not enough. */
export async function knownBuildingPhoto(city: string, place: LatLon & { address: string }): Promise<BuildingPhoto | null> {
  const key = addressKey(place.address);
  if (!key) return null;
  const buildings = await query<LatLon & { data: BuildingPhoto }>(
    "select lat, lon, data from photos where city = $1 and address_key = $2",
    [city, key],
  );
  return buildings.find((building) => distanceBetween(place, building) < SAME_PLACE)?.data ?? null;
}
