import { expect, it } from "vitest";
import { lotIdOf } from "./owners";
import { homesOf, kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  PermitNumber: "BD24028557001B001", ScopeofWork: "NEW CONSTRUCTION", WorkItems: "SINGLE FAMILY RESIDENCE", BuildingPermitStatusDescription: "Active",
  DeliveryAddress: "4830 NW 15 AV # 2", FolioNumber: 131230150940, TotalSQFT: 2400, PlanCreatedDate: Date.UTC(2024, 11, 4), IssuedDate: Date.UTC(2025, 4, 19),
  Latitude: 25.8194, Longitude: -80.2218,
};

it("reads a permit", () => {
  expect(readPermit(row)?.project).toMatchObject({
    address: "4830 NW 15th Avenue", homes: 1, lotId: "0131230150940", filedOn: "2024-12-04", permittedOn: "2025-05-19",
  });
});

it("drops a permit with a pin outside the city", () => {
  expect(readPermit({ ...row, Latitude: 26.869, Longitude: -81.323 })).toBeNull();
});

it("tells buildings from pools and paving", () => {
  expect(kindOf({ ...row, WorkItems: "DOCK|MULTI-FAMILY (CONDO)|GENERAL OFFICE" })).toBe("new_building");
  expect(kindOf({ ...row, WorkItems: "GENERAL RETAIL" })).toBe("new_building");
  expect(kindOf({ ...row, WorkItems: "GENERAL RETAIL", TotalSQFT: 90 })).toBeNull();
  expect(kindOf({ ...row, WorkItems: "NEW POOL / SPA OR FOUNTAIN" })).toBeNull();
  expect(kindOf({ ...row, ScopeofWork: "DEMOLITION", WorkItems: "DEMOLITION - INTERIOR" })).toBeNull();
  expect(kindOf({ ...row, ScopeofWork: "DEMOLITION", WorkItems: "DEMOLITION - TOTAL" })).toBe("demolition");
});

it("does not guess how many homes a tower has", () => {
  expect(homesOf("MULTI-FAMILY (CONDO)|SINGLE FAMILY RESIDENCE")).toBeUndefined();
  expect(homesOf("TWO-FAMILY RESIDENCE")).toBe(2);
});

it("follows the status", () => {
  expect(stageOf({ BuildingPermitStatusDescription: "Final" })).toBe("finished");
  expect(stageOf({ BuildingPermitStatusDescription: "Revoked" })).toBeNull();
});

it("reads folio numbers and links without the contractor", () => {
  expect(lotIdOf(102100001020)).toBe("0102100001020");
  expect(lotIdOf(12)).toBeUndefined();
  expect(projectSourceUrl({ id: row.PermitNumber })).not.toContain("Company");
});
