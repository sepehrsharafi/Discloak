import { describe, expect, test } from "vitest";
import { plausibleSize, type SizeClaim } from "./sizes";

const newBuilding = (claim: Partial<SizeClaim>): SizeClaim => ({ isWholeBuilding: true, ...claim });
const conversion = (claim: Partial<SizeClaim>): SizeClaim => ({ isWholeBuilding: false, ...claim });

describe("floors that must be a typing error are dropped", () => {
  test.each([
    ["2.5 floors typed as 25", newBuilding({ floors: 25, homes: 2, height: 35, floorArea: 1857 })],
    ["the height typed the same way", conversion({ floors: 25, homes: 2, height: 255, floorArea: 500, lot: { floors: 2.5 } })],
    ["a tower where the city knows 11 floors", conversion({ floors: 103, homes: 56, floorArea: 1027, lot: { floors: 11, homes: 57 } })],
    ["higher than anything in the city", newBuilding({ floors: 1000, height: 10_000, floorArea: 1_000_000 })],
  ])("%s", (_, claim) => {
    expect(plausibleSize(claim)).toEqual({ floors: undefined, homes: claim.homes });
  });
});

describe("real buildings keep their floors", () => {
  test.each([
    ["an office tower without homes", newBuilding({ floors: 62, height: 1413, floorArea: 2_075_860 })],
    ["a tower with a wrong height", newBuilding({ floors: 75, homes: 126, height: 90, floorArea: 787_455 })],
    ["a tower with a wrong area", newBuilding({ floors: 11, height: 122, floorArea: 1500 })],
    ["a tower where only a cafe changes", conversion({ floors: 85, homes: 146, floorArea: 2646, height: 1396 })],
    ["a tower with a few large homes", conversion({ floors: 58, homes: 31, floorArea: 1200, lot: { floors: 57 } })],
    ["a tower nothing else is known about", conversion({ floors: 39, floorArea: 1105 })],
    ["an ordinary house", newBuilding({ floors: 4, homes: 1, height: 21, floorArea: 900 })],
  ])("%s", (_, claim) => expect(plausibleSize(claim).floors).toBe(claim.floors));
});

test("more homes than fit on the floors are dropped, unless the city counts them too", () => {
  expect(plausibleSize(conversion({ floors: 6, homes: 44_695, lot: { homes: 69 } }))).toEqual({ floors: 6, homes: undefined });
  expect(plausibleSize(conversion({ floors: 2, homes: 1100, lot: { homes: 2 } }))).toEqual({ floors: 2, homes: undefined });
  expect(plausibleSize(conversion({ floors: 332, homes: 418, lot: { floors: 37, homes: 418 } }))).toEqual({ floors: undefined, homes: 418 });
  expect(plausibleSize(newBuilding({ floors: 27, homes: 1071, floorArea: 1_100_490 }))).toEqual({ floors: 27, homes: 1071 });
});
