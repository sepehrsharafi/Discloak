import { buildingPhoto } from "@/photos";
import { cityLookup, readAddress, readLocation } from "../lookup";

function readBuilding(params: URLSearchParams) {
  const [location, address] = [readLocation(params), readAddress(params)];
  return location && address ? { ...location, address } : null;
}

export const GET = cityLookup(readBuilding, (_, building, city) => buildingPhoto(city.id, building));
