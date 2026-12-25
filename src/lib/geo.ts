import type { LatLon } from "@/cities/types";

const EARTH_RADIUS = 6_371_008.8;
const METERS_PER_DEGREE = (Math.PI / 180) * EARTH_RADIUS;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Great-circle distance in meters. */
export function distanceBetween(a: LatLon, b: LatLon) {
  const dLat = radians(b.lat - a.lat);
  const dLon = radians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h));
}

/** Closer than this, two spots are practically the same one: a click on a building, and the address of that building. */
const NEXT_DOOR = 80;
export const isNextDoor = (a: LatLon, b: LatLon) => distanceBetween(a, b) <= NEXT_DOOR;

export type Bounds = { south: number; west: number; north: number; east: number };

export const contains = ({ south, west, north, east }: Bounds, { lat, lon }: LatLon) =>
  lat >= south && lat <= north && lon >= west && lon <= east;

function insideRing(ring: number[][], { lat, lon }: LatLon) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i];
    const [px, py] = ring[j];
    if (y > lat !== py > lat && lon < ((px - x) * (lat - y)) / (py - y) + x) inside = !inside;
  }
  return inside;
}

/** Whether a point lies in a shape of [lon, lat] rings: an outline, then its holes. */
export const insidePolygon = ([outline, ...holes]: number[][][], point: LatLon) =>
  insideRing(outline, point) && !holes.some((hole) => insideRing(hole, point));

/** The square that contains a circle. Datasets can only be asked for squares. */
export function boundsAround({ lat, lon }: LatLon, radius: number) {
  const dLat = radius / METERS_PER_DEGREE;
  const dLon = dLat / Math.cos(radians(lat));
  return {
    south: lat - dLat,
    north: lat + dLat,
    west: lon - dLon,
    east: lon + dLon,
  };
}

/** A closed ring of [lon, lat] points around a center. */
export function circleRing({ lat, lon }: LatLon, radius: number, steps = 96) {
  const dLat = radius / METERS_PER_DEGREE;
  const dLon = dLat / Math.cos(radians(lat));
  return Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const angle = (i / steps) * 2 * Math.PI;
    return [lon + dLon * Math.cos(angle), lat + dLat * Math.sin(angle)];
  });
}
