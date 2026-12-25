import { expect, test } from "vitest";
import { type Boundary, nameAt } from "./boundaries";

const square = (from: number, to: number): [number, number][] => [
  [from, from], [to, from], [to, to], [from, to], [from, from],
];

const boundaries: Boundary[] = [
  { name: "Ring", shape: { type: "Polygon", coordinates: [square(0, 10), square(4, 6)] } },
  { name: "Islands", shape: { type: "MultiPolygon", coordinates: [[square(20, 21)], [square(4, 6)]] } },
];

test("a point belongs to the area around it", () => {
  expect(nameAt(boundaries, { lat: 1, lon: 1 })).toBe("Ring");
  expect(nameAt(boundaries, { lat: 20.5, lon: 20.5 })).toBe("Islands");
  expect(nameAt(boundaries, { lat: 15, lon: 15 })).toBeUndefined();
});

test("a hole is not part of the area", () => {
  expect(nameAt(boundaries, { lat: 5, lon: 5 })).toBe("Islands");
});
