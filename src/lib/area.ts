import type { LatLon } from "@/cities/types";
import type { Bounds } from "./geo";
import { fromMercator, toMercator } from "./mercator";

/** Enough for any shape a finger can draw, and still short enough for a web address. */
const MOST_CORNERS = 40;
const FEWEST_CORNERS = 3;

export type ScreenPoint = { x: number; y: number };

/** "40.75831,-73.97373_40.75902,-73.97411_…", one meter precise. */
export const writeArea = (corners: LatLon[]) =>
  corners.map(({ lat, lon }) => `${lat.toFixed(5)},${lon.toFixed(5)}`).join("_");

/** Null when it is not a shape on earth. */
export function readArea(text: string | null): LatLon[] | null {
  const corners = (text ?? "").split("_").map((corner) => {
    const [lat, lon] = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(corner) ? corner.split(",").map(Number) : [NaN, NaN];
    return { lat, lon };
  });
  if (corners.length < FEWEST_CORNERS || corners.length > MOST_CORNERS) return null;
  return corners.every(({ lat, lon }) => Math.abs(lat) <= 90 && Math.abs(lon) <= 180) ? corners : null;
}

export function boundsOf(corners: LatLon[]): Bounds {
  const lats = corners.map(({ lat }) => lat);
  const lons = corners.map(({ lon }) => lon);
  return { south: Math.min(...lats), west: Math.min(...lons), north: Math.max(...lats), east: Math.max(...lons) };
}

/**
 * A rectangle a little larger than what the corners span, on a grid that fits
 * its size. A map that moves only a bit then stays inside the same one.
 */
export function roundOut(corners: LatLon[]): LatLon[] {
  const { south, west, north, east } = boundsOf(corners);
  const [from, to] = [toMercator({ lat: north, lon: west }), toMercator({ lat: south, lon: east })];
  // Between an eighth and a quarter of the width.
  const step = 2 ** Math.floor(Math.log2((to.x - from.x) / 4));
  const [left, top] = [from.x, from.y].map((at) => Math.floor(at / step) * step);
  const [right, bottom] = [to.x, to.y].map((at) => Math.ceil(at / step) * step);
  return [[left, top], [right, top], [right, bottom], [left, bottom]].map(([x, y]) => fromMercator({ x, y }));
}

/** How far a point is from the straight line between two others. */
function offLine({ x, y }: ScreenPoint, a: ScreenPoint, b: ScreenPoint) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const length = Math.hypot(dx, dy);
  return length === 0 ? Math.hypot(x - a.x, y - a.y) : Math.abs(dy * (x - a.x) - dx * (y - a.y)) / length;
}

/** Leaves out every point that hardly bends the line (Douglas-Peucker). */
function straighten(points: ScreenPoint[], tolerance: number): ScreenPoint[] {
  if (points.length < 3) return points;
  const [first, last] = [points[0], points.at(-1)!];
  let [farthest, distance] = [0, 0];
  for (let index = 1; index < points.length - 1; index++) {
    const off = offLine(points[index], first, last);
    if (off > distance) [farthest, distance] = [index, off];
  }
  if (distance <= tolerance) return [first, last];
  return [...straighten(points.slice(0, farthest + 1), tolerance), ...straighten(points.slice(farthest), tolerance).slice(1)];
}

/** Turns hundreds of points along a drawn line into the few corners that make its shape. Null when there is none. */
export function cornersOf(line: ScreenPoint[]): ScreenPoint[] | null {
  let tolerance = 2;
  let corners = straighten(line, tolerance);
  while (corners.length > MOST_CORNERS) corners = straighten(line, (tolerance *= 1.5));
  return corners.length < FEWEST_CORNERS ? null : corners;
}
