import type { Geometry } from "geojson";
import { describe, expect, it } from "vitest";
import { buildingUnder } from "./building-under";

const block = (x: number, y: number, size: number) => [
  [[x, y], [x + size, y], [x + size, y + size], [x, y + size], [x, y]],
];
const polygon = (coordinates: number[][][]): Geometry => ({ type: "Polygon", coordinates });

describe("the building under the pointer", () => {
  const base = block(0, 0, 10);
  const tower = block(3, 3, 4);

  it("is the whole one, not the tower on top of it", () => {
    expect(buildingUnder([polygon(tower), polygon(base)], { lon: 5, lat: 5 })?.coordinates).toEqual(base);
  });

  it("leaves out others of the same height", () => {
    const neighbor = block(20, 0, 30);
    const shape: Geometry = { type: "MultiPolygon", coordinates: [neighbor, base] };
    expect(buildingUnder([shape], { lon: 5, lat: 5 })?.coordinates).toEqual(base);
  });

  it("is nothing between buildings", () => {
    expect(buildingUnder([polygon(base)], { lon: 15, lat: 5 })).toBeUndefined();
  });
});
