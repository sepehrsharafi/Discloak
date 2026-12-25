"use client";

import type { LatLon } from "@/cities/types";
import { useRemote } from "@/lib/use-remote";
import type { BuildingPhoto } from "@/photos/types";

/** A photo of this exact building, or null while there is none to show. */
export function usePhoto({ city, address, lat, lon }: LatLon & { city: string; address: string }) {
  const query = new URLSearchParams({ lat: String(lat), lon: String(lon), address });
  const photo = useRemote<BuildingPhoto | null>(`/api/${city}/photo?${query}`);
  return photo.status === "ready" ? photo.data : null;
}
