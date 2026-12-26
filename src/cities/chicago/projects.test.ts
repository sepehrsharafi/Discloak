import { expect, it } from "vitest";
import { lotIdOf } from "./owners";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const built = (work_description: string) => kindOf({ permit_type: "PERMIT - NEW CONSTRUCTION", work_description });

it("keeps buildings, not tents, garages or parks", () => {
  expect(built("ERECT A NEW 2 STORY SINGLE FAMILY RESIDENCE W/ BASEMENT, REAR PATIO AND DETACHED 2 CAR FRAME GARAGE")).toBe("new_building");
  expect(built("FOUNDATION ONLY FOR A 5-STORY RESIDENTIAL BUILDING (31 TOTAL UNITS)")).toBe("new_building");
  expect(built("CORE AND SHELL PERMIT FOR THE NEW CONSTRUCTION OF A 7-STORY CASINO, PARKING, AND EVENT CENTER BUILDING")).toBe("new_building");
  expect(built("PHASE 2- 5 STORY MULTI-USE BUILDING WITH 40 RESIDENTIAL UNITS")).toBe("new_building");
  expect(built("REVISION TO PERMIT 101035924 FOR A 9 STORY RESIDENTIAL BUILDING")).toBeNull();
  expect(built("ERECT ONE (1) 40X66 STRUCTURES TENT.")).toBeNull();
  expect(built("ERECTION OF TEMPORARY STAGE FOR A CONCERT")).toBeNull();
  expect(built("LEGALIZATION OF EXISTING 1 STORY DETACHED PRIVATE GARAGE, ACCESSORY TO EXISTING 2 STORY BUILDING")).toBeNull();
  expect(built("IMPROVEMENTS TO COLUMBUS PARK IN TWO AREAS")).toBeNull();
  expect(built("INITIAL TENANT BUILD-OUT OF OFFICE SPACE IN EXISTING 1-STORY WAREHOUSE BUILDING")).toBeNull();
});

it("only counts conversions into several homes", () => {
  expect(kindOf({ permit_type: "PERMIT - RENOVATION/ALTERATION", residential_unit_change: "9" })).toBe("conversion");
  expect(kindOf({ permit_type: "PERMIT - RENOVATION/ALTERATION", residential_unit_change: "1" })).toBeNull();
});

it("follows the permit status", () => {
  expect(stageOf({ permit_status: "ACTIVE" })).toBe("approved_to_build");
  expect(stageOf({ permit_status: "SUSPENDED" })).toBe("on_hold");
  expect(stageOf({ permit_status: "EXPIRED" })).toBeNull();
});

it("reads a permit with its lot and community", () => {
  const row = {
    permit_: "101087621", permit_type: "PERMIT - NEW CONSTRUCTION", permit_status: "ACTIVE", street_number: "1653", street_direction: "W",
    street_name: "WOLFRAM ST", work_description: "FULL BUILDING PERMIT FOR 2-STORY SINGLE FAMILY RESIDENCE", pin_list: "1430225002 | 1430225003",
    community_area: "6", latitude: "41.93", longitude: "-87.67",
  };
  expect(readPermit(row, new Map([["6", "Lake View"]]))?.project).toMatchObject({
    address: "1653 West Wolfram Street", lotId: "14302250020000", floors: 2, homes: 1, area: ["Lake View"],
  });
});

it("lot numbers are complete or missing", () => {
  expect(lotIdOf("17-18-210-033-0000")).toBe("17182100330000");
  expect(lotIdOf("1718")).toBeUndefined();
});

it("links to a record without names", () => {
  expect(projectSourceUrl({ id: "101087621" })).not.toMatch(/contact|work_description/);
});
