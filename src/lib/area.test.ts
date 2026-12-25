import { describe, expect, it } from "vitest";
import { boundsOf, cornersOf, readArea, roundOut, writeArea } from "./area";

const square = [{ lat: 40.75, lon: -73.98 }, { lat: 40.76, lon: -73.98 }, { lat: 40.76, lon: -73.97 }];

describe("an area in a web address", () => {
  it("comes back the way it was drawn", () => {
    expect(readArea(writeArea(square))).toEqual(square);
    expect(boundsOf(square)).toEqual({ south: 40.75, north: 40.76, west: -73.98, east: -73.97 });
  });

  it("is nothing when it is no shape", () => {
    for (const text of [null, "", "1,2_3,4", "1,2_3,4_x,5", "1,2_3,4_95,5", "1,2_3,4_,5", Array(41).fill("1,2").join("_")]) {
      expect(readArea(text)).toBeNull();
    }
  });
});

describe("the area to ask for", () => {
  const seen = (lat: number, lon: number) => [
    { lat: lat + 0.004, lon: lon - 0.004 }, { lat: lat + 0.004, lon: lon + 0.004 },
    { lat: lat - 0.004, lon: lon + 0.004 }, { lat: lat - 0.004, lon: lon - 0.004 },
  ];

  it("holds everything that shows, and not much more", () => {
    for (const [lat, lon] of [[40.6862, -73.9785], [-33.87, 151.21], [51.5, 0.001]]) {
      const [shown, asked] = [boundsOf(seen(lat, lon)), boundsOf(roundOut(seen(lat, lon)))];
      expect(asked.south).toBeLessThanOrEqual(shown.south);
      expect(asked.west).toBeLessThanOrEqual(shown.west);
      expect(asked.north).toBeGreaterThanOrEqual(shown.north);
      expect(asked.east).toBeGreaterThanOrEqual(shown.east);
      expect(asked.east - asked.west).toBeLessThanOrEqual(0.008 * 1.5);
    }
  });

  it("stays the same for most small moves", () => {
    const asked = Array.from({ length: 50 }, (_, step) => writeArea(roundOut(seen(40.6862, -73.9785 + step * 0.00002))));
    expect(new Set(asked).size).toBeLessThanOrEqual(3);
  });
});

describe("a drawn line", () => {
  it("keeps its shape with few corners", () => {
    const circle = Array.from({ length: 600 }, (_, step) => {
      const angle = (step / 600) * 2 * Math.PI;
      return { x: 300 * Math.cos(angle), y: 300 * Math.sin(angle) };
    });
    const corners = cornersOf(circle)!;
    expect(corners.length).toBeGreaterThan(10);
    expect(corners.length).toBeLessThanOrEqual(40);
  });

  it("is no area when it is only a dash or a tap", () => {
    expect(cornersOf([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 90, y: 1 }])).toBeNull();
    expect(cornersOf([{ x: 4, y: 4 }])).toBeNull();
  });
});
