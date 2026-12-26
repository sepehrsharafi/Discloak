import { expect, it } from "vitest";
import { homesOf, kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  permit_number: "BLD2026-19746", application_type: "Building Permit", worktype: "New", plan_review_type: "Residential 1/2", application_status: "Open",
  permit_address: "2005 BRENGLE AVE", processed_date: "2026-08-01T00:00:00.000", issue_permit_date: "2026-08-27T00:00:00.000", project_name: "LOT 142 PHASE 8 LAUREATE PARK 2459",
  neighborhood: "Meridian Park",
};
const spot = { lat: 28.57, lon: -81.41 };

it("reads a permit and looks up where it is", () => {
  expect(readPermit(row, () => spot)?.project).toMatchObject({ address: "2005 Brengle Avenue", homes: 1, permittedOn: "2026-08-27", area: ["Meridian Park"], ...spot });
  expect(readPermit({ ...row, permit_address: "No Address" }, () => spot)).toBeNull();
});

it("does not take a plot for a number of homes", () => {
  expect(homesOf({ plan_review_type: "Residential 3 or more", project_name: "UNIT 1214 STOREY PARK" })).toBeUndefined();
  expect(homesOf({ plan_review_type: "Commercial", project_name: "LOT 12" })).toBeUndefined();
});

it("follows the status", () => {
  expect(stageOf({ application_status: "Open", processed_date: "2026-08-01" }, "2023-12-25")).toBe("proposed");
  expect(stageOf({ application_status: "Hold" })).toBe("on_hold");
  expect(stageOf({ application_status: "Finaled" })).toBe("finished");
  expect(stageOf({ application_status: "Closed" })).toBeNull();
});

it("leaves out sales trailers and links without the owner", () => {
  expect(kindOf({ ...row, project_name: "TEMPORARY SALES TRAILER" })).toBeNull();
  expect(kindOf({ ...row, application_type: "Demolition Permit", project_name: "INTERIOR DEMO" })).toBeNull();
  expect(projectSourceUrl({ id: row.permit_number })).not.toMatch(/owner|contractor|project_name/);
});
