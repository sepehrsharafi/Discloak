import { expect, test } from "vitest";
import { parcelAt, type Parcel } from "../france/parcels";
import { contains, distanceToShape, middleOf, type Geometry, type Polygon } from "./shapes";

const square = (west: number, south: number, size: number): Polygon[number] => [
  [west, south], [west + size, south], [west + size, south + size], [west, south + size], [west, south],
];
const shape = (...rings: Polygon): Geometry => ({ type: "Polygon", coordinates: rings });

test("a courtyard is not part of the building around it", () => {
  const ring = shape(square(2, 48, 0.003), square(2.001, 48.001, 0.001));
  expect(contains(ring, { lat: 48.0005, lon: 2.0005 })).toBe(true);
  expect(contains(ring, { lat: 48.0015, lon: 2.0015 })).toBe(false);
});

test("distances are in meters", () => {
  // A ten thousandth of a degree of latitude is 11 meters.
  expect(distanceToShape(shape(square(2, 48, 0.001)), { lat: 47.9999, lon: 2.0005 })).toBeCloseTo(11.1, 0);
});

test("the middle always lies on the parcel", () => {
  const corner = shape([[2, 48], [2.003, 48], [2.003, 48.0005], [2.0005, 48.0005], [2.0005, 48.003], [2, 48.003], [2, 48]]);
  expect(distanceToShape(corner, middleOf(corner))).toBeLessThan(0.01);
});

test("a door on the sidewalk belongs to the closest parcel", () => {
  const parcels: Parcel[] = [
    { id: "left", shape: shape(square(2, 48, 0.001)) },
    { id: "right", shape: shape(square(2.001, 48, 0.001)) },
  ];
  expect(parcelAt(parcels, { lat: 47.99995, lon: 2.0015 })?.id).toBe("right");
  expect(parcelAt(parcels, { lat: 47.999, lon: 2.0015 })).toBeNull();
});
