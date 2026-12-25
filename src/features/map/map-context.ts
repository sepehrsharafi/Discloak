import type { Map } from "maplibre-gl";
import { createContext, use } from "react";

export const MapContext = createContext<Map | "failed" | null>(null);

/** The map, or null until it can be drawn on. */
export function useMap() {
  const map = use(MapContext);
  return map === "failed" ? null : map;
}

/** Whether there will be no map, because it did not load or the browser cannot draw it. */
export const useMapFailed = () => use(MapContext) === "failed";
