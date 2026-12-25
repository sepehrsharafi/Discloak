import type { Geometry, Polygon, Position } from "geojson";
import type { LatLon } from "@/cities/types";
import { insidePolygon } from "@/lib/geo";

/** Only good for comparing shapes in the same place. */
function areaOf([outline]: Position[][]) {
  let sum = 0;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    sum += (outline[j][0] - outline[i][0]) * (outline[j][1] + outline[i][1]);
  }
  return Math.abs(sum / 2);
}

/**
 * The whole building at a point. The map cuts a building into pieces by height,
 * a tower on top of its base, and stacks them inside the outline: the biggest
 * shape is the building. It also stores buildings of the same height as one
 * shape, whole blocks of them, so only the polygon at the point counts.
 */
export function buildingUnder(shapes: Geometry[], point: LatLon): Polygon | undefined {
  const [biggest] = shapes
    .flatMap((shape) => {
      if (shape.type === "Polygon") return [shape.coordinates];
      return shape.type === "MultiPolygon" ? shape.coordinates : [];
    })
    .filter((polygon) => insidePolygon(polygon, point))
    .sort((a, b) => areaOf(b) - areaOf(a));
  return biggest && { type: "Polygon", coordinates: biggest };
}
