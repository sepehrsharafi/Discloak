import { describe, expect, it } from "vitest";
import { floorsIn, homesIn } from "./descriptions";

describe("homesIn", () => {
  it("reads the ways six cities count homes", () => {
    expect(homesIn("NEW 3 STORY 13 UNITS 100% AFFORDABLE HOUSING APARTMENT")).toBe(13);
    expect(homesIn("FULL BUILDING PERMIT FOR A 3-STORY 3 D.U. BUILDING")).toBe(3);
    expect(homesIn("PROPOSED 3 STORY/4 UNIT RESIDENCE")).toBe(4);
    expect(homesIn("erect a new building containing (7) townhouse units with (7) parking spots")).toBe(7);
    expect(homesIn("Erect a new 3-story four-family dwelling.")).toBe(4);
    expect(homesIn("NEW 2 STORY SINGLE FAMILY RESIDENCE W/ BASEMENT")).toBe(1);
  });

  it("takes a total with its parts, but no numbers that disagree", () => {
    expect(homesIn("(31 TOTAL UNITS - 9 EFFICIENCY UNITS + 9 APARTMENTS + 22 DWELLING UNITS)")).toBe(31);
    expect(homesIn("originally 9 residential units, reduced to 6 residential units")).toBe(6);
    expect(homesIn("one building with 12 units and another with 20 units")).toBeUndefined();
    expect(homesIn("For a new building containing (1) SDU and (1) ADU")).toBeUndefined();
  });

  it("does not add the affordable share or homes that stand already", () => {
    expect(homesIn("NEW 5 STORY 19 UNITS APARTMENT (2 Units for Extremely Low Income)")).toBe(19);
    expect(homesIn("NEW 8 STORY 92 UNITS (11% ELI = 11 UNITS)")).toBe(92);
    expect(homesIn("Demolish existing 2 family structure and erect 6 unit structure")).toBe(6);
  });

  it("adds the two sorts of homes Chicago counts apart", () => {
    expect(homesIn("31-STORY BUILDING (154 EFFICIENCY UNITS & 339 DWELLING UNITS)")).toBe(493);
    expect(homesIn("31 TOTAL UNITS - 9 EFFICIENCY UNITS + 22 DWELLING UNITS")).toBe(31);
  });

  it("reads numbers that are written twice", () => {
    expect(homesIn("FOR USE AS ONE HUNDRED FIFTY-FIVE (155) DWELLING UNITS")).toBe(155);
    expect(homesIn("STRUCTURE FOR USE AS NINETEEN (19) DWELLING UNITS")).toBe(19);
    expect(floorsIn("ERECTION OF A FIFTY-FOUR (54) STORY STRUCTURE")).toBe(54);
  });

  it("does not count anything else", () => {
    expect(homesIn("LT 1050 SQ 5860 - Affordable dwelling unit")).toBeUndefined();
    expect(homesIn("3 STORY HOUSES PER SB 684Unit 6 - WITH GARAGE")).toBeUndefined();
    expect(homesIn("INSTALL 3 HVAC UNITS")).toBeUndefined();
    expect(homesIn("NEW 1-STORY BANK WITH 4 PARKING SPACES")).toBeUndefined();
  });
});
