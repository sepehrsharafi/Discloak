import { expect, test } from "vitest";
import { type Filing, onePerBuilding } from "./one-per-building";

const filing = (change: Partial<Filing> & { id: string }) => ({
  kind: "conversion" as const,
  stage: "approved_to_build" as const,
  buildingId: "1001",
  houseNumber: "592",
  street: "7 AVENUE",
  floors: 38,
  floorsBefore: 38,
  filedOn: "2024-01-01",
  ...change,
});
const kept = (...filings: ReturnType<typeof filing>[]) => onePerBuilding(filings).map(({ id }) => id);

test("the filing that adds homes speaks for the whole tower, whichever door the others name", () => {
  const cafe = filing({ id: "cafe", houseNumber: "5", street: "TIMES SQUARE", filedOn: "2026-01-01" });
  expect(kept(cafe, filing({ id: "homes", stage: "proposed", homes: 1224 }), filing({ id: "office" }))).toEqual(["homes"]);
});

test("without a difference in size, the furthest along wins, then the newest", () => {
  const older = filing({ id: "older" });
  const newer = filing({ id: "newer", filedOn: "2025-01-01" });
  expect(kept(filing({ id: "plan", stage: "proposed", filedOn: "2026-01-01" }), older, newer)).toEqual(["newer"]);
});

test("row houses that share a building number stay apart", () => {
  const house = (id: string, houseNumber: string) => filing({ id, houseNumber, floors: 4, floorsBefore: 4 });
  expect(kept(house("a", "75-01"), house("b", "75-03"), house("c", "75-03"))).toHaveLength(2);
});

test("a rear building, another kind and another building number are all something else", () => {
  const front = filing({ id: "front", kind: "demolition", floors: undefined });
  const rear = filing({ id: "rear", kind: "demolition", floors: undefined, houseNumber: "592 REAR" });
  const tower = filing({ id: "tower", kind: "new_building", buildingId: "1002" });
  const twin = filing({ id: "twin", kind: "new_building", buildingId: "1003" });
  expect(kept(front, rear, tower, twin)).toHaveLength(4);
});
