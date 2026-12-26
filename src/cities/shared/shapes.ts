import type { LatLon } from "../types";
import { boundsAround, insidePolygon } from "@/lib/geo";

/** Corners as [lon, lat]. The first ring is the outline, the others are holes. */
export type Polygon = [number, number][][];
export type Geometry = { type: "Polygon"; coordinates: Polygon } | { type: "MultiPolygon"; coordinates: Polygon[] };

const polygonsOf = (shape: Geometry) => (shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates);

export const contains = (shape: Geometry, point: LatLon) =>
  polygonsOf(shape).some((polygon) => insidePolygon(polygon, point));

/** A part of a city, such as a neighborhood. */
export type Boundary = { name: string; shape: Geometry };

/** The name of the area around a point, if there is one. */
export const nameAt = (boundaries: Boundary[], point: LatLon) => boundaries.find(({ shape }) => contains(shape, point))?.name;

/** Meters to the nearest edge, 0 when the point is inside. */
export function distanceToShape(shape: Geometry, point: LatLon) {
  if (contains(shape, point)) return 0;
  // Close enough to flat at the size of a parcel.
  const { north, east } = boundsAround(point, 1);
  const flat = ([lon, lat]: [number, number]) => [(lon - point.lon) / (east - point.lon), (lat - point.lat) / (north - point.lat)];
  let nearest = Infinity;
  for (const ring of polygonsOf(shape).flat()) {
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = flat(ring[i - 1]);
      const [bx, by] = flat(ring[i]);
      const [dx, dy] = [bx - ax, by - ay];
      const along = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
      nearest = Math.min(nearest, Math.hypot(ax + along * dx, ay + along * dy));
    }
  }
  return nearest;
}

/** The smallest box around a shape. */
export function boundsOf(shape: Geometry) {
  const bounds = { south: Infinity, west: Infinity, north: -Infinity, east: -Infinity };
  for (const [lon, lat] of polygonsOf(shape).flat(2)) {
    bounds.south = Math.min(bounds.south, lat);
    bounds.north = Math.max(bounds.north, lat);
    bounds.west = Math.min(bounds.west, lon);
    bounds.east = Math.max(bounds.east, lon);
  }
  return bounds;
}

/** A point in the middle of a shape. For an L-shaped one it moves to the nearest corner. */
export function middleOf(shape: Geometry): LatLon {
  const outlines = polygonsOf(shape).map(([outline]) => outline);
  const outline = outlines.reduce((largest, ring) => (areaOf(ring) > areaOf(largest) ? ring : largest));
  const { south, west, north, east } = boundsOf({ type: "Polygon", coordinates: [outline] });
  const middle = { lat: (south + north) / 2, lon: (west + east) / 2 };
  if (contains(shape, middle)) return middle;
  const nearness = ([lon, lat]: [number, number]) => Math.hypot(lon - middle.lon, lat - middle.lat);
  const [lon, lat] = outline.reduce((best, corner) => (nearness(corner) < nearness(best) ? corner : best));
  return { lat, lon };
}

function areaOf(ring: Polygon[number]) {
  let twice = 0;
  for (let i = 1; i < ring.length; i++) twice += ring[i - 1][0] * ring[i][1] - ring[i][0] * ring[i - 1][1];
  return Math.abs(twice) / 2;
}

/** The size of a shape in square meters, and which part of it, from 0 to 1, lies on another one. Counted on a grid of points. */
export function areaOn(shape: Geometry, other: Geometry = shape) {
  const steps = 24;
  const { south, west, north, east } = boundsOf(shape);
  const { north: up, east: right } = boundsAround({ lat: south, lon: west }, 1);
  const [height, width] = [(north - south) / (up - south), (east - west) / (right - west)];
  let [inside, shared] = [0, 0];
  for (let i = 0.5; i < steps; i++) {
    for (let j = 0.5; j < steps; j++) {
      const point = { lat: south + ((north - south) * i) / steps, lon: west + ((east - west) * j) / steps };
      if (!contains(shape, point)) continue;
      inside++;
      if (contains(other, point)) shared++;
    }
  }
  return { total: (inside / steps ** 2) * height * width, share: inside > 0 ? shared / inside : 0 };
}
