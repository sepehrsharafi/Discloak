import type { LatLon } from "../types";

type Ring = [lon: number, lat: number][];

export type Shape =
  | { type: "Polygon"; coordinates: Ring[] }
  | { type: "MultiPolygon"; coordinates: Ring[][] };

export type Boundary = { name: string; shape: Shape };

function crosses(ring: Ring, { lat, lon }: LatLon) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[j];
    if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

/** Counting every ring, a hole turns "inside" back into "outside". */
const contains = (shape: Shape, point: LatLon) =>
  (shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates).some(
    (rings) => rings.filter((ring) => crosses(ring, point)).length % 2 === 1,
  );

/** The name of the area around a point, if there is one. */
export const nameAt = (boundaries: Boundary[], point: LatLon) =>
  boundaries.find(({ shape }) => contains(shape, point))?.name;
