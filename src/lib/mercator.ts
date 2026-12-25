import type { LatLon } from "@/cities/types";

/** Web Mercator, scaled so the whole world is the unit square. */
export function toMercator({ lat, lon }: LatLon) {
  const y = Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI;
  return { x: (lon + 180) / 360, y: (1 - y) / 2 };
}

export function fromMercator({ x, y }: { x: number; y: number }): LatLon {
  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
    lon: x * 360 - 180,
  };
}
