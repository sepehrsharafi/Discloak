import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  permit_id: "BDA-2024-00084", permit_type: "Building & Development Application", work_type: "New Construction", commercial_or_residential: "Residential", status: "Issued",
  issue_date: "2026-11-15", address: "319 27TH ST, Pittsburgh, PA 15222-", work_description: "NEW CONSTRUCTION OF A 3-STORY BUILDING WITH 12 APARTMENTS",
  neighborhood: "Strip District", latitude: 40.45, longitude: -79.98,
};

it("takes an approved plan for a plan, not for a permit", () => {
  expect(readPermit(row)?.project).toMatchObject({
    address: "319 27th Street", stage: "plans_approved", floors: 3, homes: 12, filedOn: "2026-11-15", permittedOn: undefined, area: ["Strip District"],
  });
  expect(stageOf(row, "2027-01-01")).toBeNull();
});

it("follows the building permit", () => {
  const permit = { ...row, permit_type: "BUILDING" };
  expect(stageOf(permit)).toBe("approved_to_build");
  expect(stageOf({ ...permit, status: "Completed" })).toBe("finished");
  expect(stageOf({ ...permit, status: "Stop Work" })).toBe("on_hold");
  expect(stageOf({ ...permit, status: "Revoked" })).toBeNull();
});

it("leaves out squares and links without the owner", () => {
  expect(kindOf({ ...row, work_description: "REDEVELOPMENT OF PLAZA THAT INCLUDES RESURFACING, LANDSCAPING AND BENCHES." })).toBeNull();
  expect(kindOf({ ...row, permit_type: "Demolition Permit" })).toBe("demolition");
  expect(projectSourceUrl({ id: row.permit_id })).not.toMatch(/owner|contractor/);
});
