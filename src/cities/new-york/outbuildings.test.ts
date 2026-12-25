import { describe, expect, test } from "vitest";
import { type FilingText, isOutbuilding, isTrial } from "./outbuildings";

const filing = (description: string, change: Partial<FilingText> = {}): FilingText => ({
  kind: "new_building", houseNumber: "215", floors: 1, floorArea: 300, description, ...change,
});

describe("garages and sheds are left out", () => {
  test.each([
    filing("PROPOSED TWO STORY HOUSE", { houseNumber: "215 GAR" }),
    filing("", { houseNumber: "25-57GAR", kind: "demolition" }),
    filing("Change of doors", { houseNumber: "33 GARAGE", kind: "conversion" }),
    filing("NEW ONE CAR GARAGE. OBTAIN NEW C OF O."),
    filing("Hand demolition of existing garage at rear yard", { kind: "demolition", houseNumber: "31-42 REAR" }),
    filing("NEW STORAGE SHED IN THE REAR YARD OF A 2 FAMILY HOUSE"),
    filing("ONE-STORY SEMI-ATTACHED GARAGE"),
    filing("New garage, filed with the conversion of the house into two family", { houseNumber: "49-19 GAR" }),
  ])("$houseNumber $kind $description", (garage) => expect(isOutbuilding(garage)).toBe(true));
});

describe("buildings stay", () => {
  test.each([
    filing("New detached garage with ADU at 2nd floor", { houseNumber: "700 GAR", floors: 2 }),
    filing("Conversion of garage into 1 family dwelling", { houseNumber: "142-33GAR", kind: "conversion" }),
    filing("Roof parking on this parking garage", { houseNumber: "1415GAR", kind: "conversion", floorArea: 40_000 }),
    filing("Full demolition of two story building at the rear", { houseNumber: "60 REAR", kind: "demolition", floors: 2, floorArea: 1989 }),
    filing("Demo detached 1 story house with attached garage", { kind: "demolition", floorArea: 864 }),
    filing("New one story building, sidewalk shed filed separately"),
    filing("NEW PUBLIC PARKING GARAGE", { floorArea: 60_000 }),
    filing("Convert garage to retail", { kind: "conversion" }),
  ])("$houseNumber $kind $description", (building) => expect(isOutbuilding(building)).toBe(false));
});

test("filings made to try out the system are no buildings", () => {
  expect(isTrial("1 AVENUE", "test")).toBe(true);
  expect(isTrial("1 AVENUE", "1000")).toBe(true);
  expect(isTrial("TEST STREET", "int")).toBe(true);
  expect(isTrial("1 AVENUE", "Test pits and new 5 story building")).toBe(false);
  expect(isTrial("1 AVENUE")).toBe(false);
});
