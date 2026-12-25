import { describe, expect, it } from "vitest";
import { insidePolygon } from "./geo";

const square = (from: number, to: number) => [[from, from], [to, from], [to, to], [from, to], [from, from]];

describe("a point in a shape", () => {
  const courtyard = [square(0, 10), square(4, 6)];

  it("is inside the outline", () => {
    expect(insidePolygon(courtyard, { lon: 2, lat: 2 })).toBe(true);
    expect(insidePolygon(courtyard, { lon: 12, lat: 2 })).toBe(false);
  });

  it("is outside in a hole", () => {
    expect(insidePolygon(courtyard, { lon: 5, lat: 5 })).toBe(false);
  });
});
