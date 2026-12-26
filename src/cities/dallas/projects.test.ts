import { expect, it } from "vitest";
import { dayOf, kindOf, projectSourceUrl, readPermit } from "./projects";

const row = {
  permit_number: "RES-NEW-26-001956", permit_type: "Residential New Construction Permit", issued_date: "12/01/26", street_address: "3330 BEALL ST",
  work_description: "NSFAA-SINGLE FAMILY HOME -  3 BEDROOMS, 2 BATHROOMS",
};
const spot = { lat: 32.79, lon: -96.72 };

it("reads a permit and looks up where it is", () => {
  expect(readPermit(row, () => spot)?.project).toMatchObject({ address: "3330 Beall Street", homes: 1, permittedOn: "2026-12-01", ...spot });
  expect(readPermit(row, () => undefined)).toBeNull();
  expect(readPermit({ ...row, issued_date: undefined }, () => spot)).toBeNull();
});

it("tells buildings from what stands beside them", () => {
  expect(kindOf({ permit_type: "Phase - New Construction", work_description: "BLDG 1 - RES" })).toBe("new_building");
  expect(kindOf({ permit_type: "Commercial New Construction Permit", land_use: "COMMERCIAL PARKING LOT OR GARAGE" })).toBeNull();
  expect(kindOf({ permit_type: "Residential Demolition Permit", work_description: "Demolish Existing House & Foundation System" })).toBe("demolition");
});

it("reads dates and links without the contractor", () => {
  expect(dayOf("02/29/24")).toBe("2024-02-29");
  expect(dayOf("")).toBeFalsy();
  expect(projectSourceUrl({ id: row.permit_number })).not.toMatch(/contractor|work_description/);
});
