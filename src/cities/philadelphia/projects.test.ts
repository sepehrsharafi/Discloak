import { expect, it } from "vitest";
import { homesOf, kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const building = {
  permitnumber: "CP-2026-003608", permittype: "Building", typeofwork: "New Construction", status: "Issued", address: "2507 ALMOND ST",
  scope: "NEW CONSTRUCTION OF A FIVE (5) STORY STRUCTURE FOR USE AS ONE HUNDRED FIFTY-FIVE (155) DWELLING UNITS", issued: "2026-09-10T04:00:00Z",
  moved_in: null, units: "155", stories: "5", lot: "885810700", lat: 39.97, lon: -75.12,
};
const zoning = { ...building, permitnumber: "ZP-2026-005500", permittype: "Zoning", units: null, stories: null };

it("reads a building permit", () => {
  expect(readPermit(building)?.project).toMatchObject({
    address: "2507 Almond Street", floors: 5, homes: 155, lotId: "885810700", stage: "approved_to_build", permittedOn: "2026-09-10",
  });
});

it("takes a zoning permit for approved plans, for three years", () => {
  expect(stageOf(zoning, "2023-12-25")).toBe("plans_approved");
  expect(stageOf({ ...zoning, issued: "2022-01-01" }, "2023-12-25")).toBeNull();
  expect(stageOf({ ...building, moved_in: "2026-12-01" }, "2023-12-25")).toBe("finished");
  expect(stageOf({ ...building, status: "Stop Work" }, "2023-12-25")).toBe("on_hold");
});

it("finds new buildings among the zoning permits", () => {
  const kind = (scope: string) => kindOf({ ...zoning, scope });
  expect(kind("For the erection of an attached structure with roof deck and roof deck access structure.")).toBe("new_building");
  expect(kind("New construction of 3 story structure with 3 dwelling units")).toBe("new_building");
  expect(kind("FOR THE ERECTION OF A REAR ADDITION ON AN EXISTING ATTACHED STRUCTURE.")).toBeNull();
  expect(kind("FOR THE ERECTION OF A REAR DECK TO THE EXISTING ATTACHED SINGLE FAMILY HOUSEHOLD LIVING HOUSE")).toBeNull();
  expect(kind("FOR THE RELOCATION OF LOT LINES TO CREATE ONE (1) LOT FROM TWO (2) EXISTING LOTS")).toBeNull();
});

it("does not take the one unit of a shop for a home", () => {
  expect(homesOf({ units: 1, scope: "ERECTION OF A WAREHOUSE", permittype: "Building" })).toBeUndefined();
  expect(homesOf({ units: 1, scope: "", permittype: "Residential Building" })).toBe(1);
});

it("links to a record without owner and contractor", () => {
  expect(projectSourceUrl({ id: "CP-2026-003608" })).not.toMatch(/owner|contractor/);
});
