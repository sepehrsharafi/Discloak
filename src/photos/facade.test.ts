import { describe, expect, it } from "vitest";
import type { Building } from "@/cities/france/buildings";
import type { Geometry, Polygon } from "@/cities/france/shapes";
import { aimAt, bearingTo, buildingAt } from "./facade";

const origin = { lat: 45.75, lon: 4.85 };
/** A place some meters east and north of the origin. */
const at = (east: number, north: number) => ({
  lat: origin.lat + north / 111_195,
  lon: origin.lon + east / (111_195 * Math.cos((origin.lat * Math.PI) / 180)),
});
const box = (west: number, south: number, east: number, north: number): Geometry => {
  const corners = [at(west, south), at(east, south), at(east, north), at(west, north), at(west, south)];
  return { type: "Polygon", coordinates: [corners.map(({ lat, lon }) => [lon, lat])] as Polygon };
};
const building = (id: string, shape: Geometry, isLight = false): Building => ({ id, shape, isLight, height: 12 });

it("knows the compass direction to a door", () => {
  expect(bearingTo(origin, at(0, 100))).toBeCloseTo(0);
  expect(bearingTo(origin, at(100, 0))).toBeCloseTo(90);
  expect(bearingTo(origin, at(-100, 0))).toBeCloseTo(270);
});

describe("the building of an address", () => {
  const land = box(0, 0, 20, 40);
  const house = building("house", box(2, 5, 18, 15));
  const neighbor = building("neighbor", box(21, 0, 40, 15));

  it("stands on the land of that address, even when the one next door is closer", () => {
    expect(buildingAt([neighbor, house], land, at(20, 0))?.id).toBe("house");
  });

  it("is not the shed in front, nor a carport", () => {
    const shed = building("shed", box(2, 0, 6, 4));
    const carport = building("carport", box(8, 0, 18, 5), true);
    expect(buildingAt([shed, carport, house], land, at(5, 0))?.id).toBe("house");
  });

  it("may be a block on the land of many addresses", () => {
    const block = building("block", box(-60, 0, 60, 15));
    expect(buildingAt([block], land, at(10, 2))?.id).toBe("block");
    expect(buildingAt([block], land, at(10, -2))).toBeNull();
  });

  it("is unknown on empty land and far from the door", () => {
    expect(buildingAt([neighbor], land, at(10, 5))).toBeNull();
    expect(buildingAt([building("far", box(0, 60, 20, 75))], box(0, 0, 20, 80), at(10, 0))).toBeNull();
  });
});

describe("aiming the camera", () => {
  const target = building("target", box(-10, 10, 10, 25));
  const door = at(0, 10);
  const aim = (camera = origin, others: Building[] = []) => aimAt(camera, target, door, [target, ...others]);

  it("looks straight at a building across the street", () => {
    expect(aim()?.bearing).toBe(0);
    expect(aim()?.share).toBeGreaterThan(0.9);
  });

  it("aims at the middle of the front, not at the door", () => {
    const bearing = aimAt(origin, target, at(9, 10), [target])!.bearing;
    expect(Math.min(bearing, 360 - bearing)).toBeLessThan(6);
  });

  it("gives up when something stands in front", () => {
    expect(aim(origin, [building("kiosk", box(-6, 4, 6, 7))])).toBeNull();
  });

  it("gives up from too close, too far, down the street or inside a building", () => {
    expect(aim(at(0, 7))).toBeNull();
    expect(aim(at(0, -20))).toBeNull();
    expect(aim(at(30, 6))).toBeNull();
    expect(aim(at(0, 12))).toBeNull();
  });
});
