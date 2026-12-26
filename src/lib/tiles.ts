import type { LatLon } from "@/cities/types";
import { toMercator } from "./mercator";

/** Half the width of the web mercator world, in its own meters. */
export const HALF_WORLD = 20_037_508.342789244;

/** The address of one tile, for plain XYZ tiles and for WMS services alike. */
export function tileAddress(template: string, zoom: number, column: number, row: number) {
  const size = (2 * HALF_WORLD) / 2 ** zoom;
  const west = -HALF_WORLD + column * size;
  const north = HALF_WORLD - row * size;
  return template
    .replace("{z}", String(zoom))
    .replace("{x}", String(column))
    .replace("{y}", String(row))
    .replace("{bbox-epsg-3857}", [west, north - size, west + size, north].join(","));
}

/** The tile a place falls on. */
export function tileAt(template: string, zoom: number, place: LatLon) {
  const { x, y } = toMercator(place);
  return tileAddress(template, zoom, Math.floor(x * 2 ** zoom), Math.floor(y * 2 ** zoom));
}
