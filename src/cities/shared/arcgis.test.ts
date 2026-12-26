import { expect, test } from "vitest";
import { centerOf } from "./arcgis";

test("the center of a site", () => {
  const square: [number, number][] = [[-2.6, 51.45], [-2.6, 51.452], [-2.598, 51.452], [-2.598, 51.45], [-2.6, 51.45]];
  const center = centerOf({ rings: [square] });
  expect(center?.lat).toBeCloseTo(51.451, 6);
  expect(center?.lon).toBeCloseTo(-2.599, 6);
  expect(centerOf({ rings: [] })).toBeUndefined();
});
