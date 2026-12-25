import { expect, it } from "vitest";
import { fromPermit, fromPlan, isNewBuilding, kindOfPermit, projectSourceUrl, siteAddress, stageOfPermit, stageOfPlan, withWholeSite } from "./projects";

const permit = {
  permit_number: "2025-161608 BP", permit_class: "C- 105 Five or More Family Bldgs", work_class: "New", status_current: "Active", number_of_floors: "4",
  housing_units: "84", permit_location: "10911 STONELAKE BLVD BLDG 2", issue_date: "2026-01-02", latitude: "30.39", longitude: "-97.74",
};

it("adds up the buildings of one complex", () => {
  const filings = [fromPermit(permit)!, fromPermit({ ...permit, permit_number: "2", permit_location: "10911 STONELAKE BLVD BLDG 3", housing_units: "16" })!];
  expect(withWholeSite(filings).map(({ project }) => project.homes)).toEqual([100, 100]);
  expect(filings[0].project.address).toBe("10911 Stonelake Boulevard");
});

it("does not take the one unit of a shop for a home", () => {
  expect(fromPermit({ ...permit, permit_class: "C- 327 Stores & Customer Services", housing_units: "1" })?.project.homes).toBeUndefined();
});

it("leaves out sheds and tents, but not the start of a factory", () => {
  expect(kindOfPermit({ permit_class: "C- 329 Com Structures Other Than Bldg", work_class: "New" })).toBeNull();
  expect(kindOfPermit({ permit_class: "C- 326 Schools", work_class: "New", description: "New portable classroom building" })).toBeNull();
  expect(kindOfPermit({ permit_class: "C- 320 Industrial Bldgs", work_class: "New", description: "TEMPORARY BUILDING PERMIT - foundations" })).toBe("new_building");
  expect(kindOfPermit({ permit_class: "R- 645 Demolition One Family Homes", work_class: "Demolition" })).toBe("demolition");
});

it("follows permits and site plans", () => {
  expect(stageOfPermit({ status_current: "Active" })).toBe("approved_to_build");
  expect(stageOfPermit({ status_current: "Expired" })).toBeNull();
  const tooOld: [string, string] = ["2023-12-25", "2023-12-25"];
  expect(stageOfPlan({ status: "Approved and Released", approval_date: "2026-01-01" }, tooOld)).toBe("plans_approved");
  expect(stageOfPlan({ status: "Approved and Released", approval_date: "2021-01-01" }, tooOld)).toBeNull();
  expect(stageOfPlan({ status: "In Review", application_start_date: "2026-01-01" }, tooOld)).toBe("proposed");
  expect(stageOfPlan({ status: "Withdrawn", application_start_date: "2026-01-01" }, tooOld)).toBeNull();
});

it("finds buildings among the site plans", () => {
  expect(isNewBuilding("Commercial. The applicant is proposing a multi-family complex with associated improvements.")).toBe(true);
  expect(isNewBuilding("Boat Dock. The applicant is proposing new boat dock and bulkhead")).toBe(false);
  expect(isNewBuilding("Commercial. The applicant is proposing to revise a previously approved site plan.")).toBe(false);
  expect(fromPlan({
    folderrsn: "13632353", status: "In Review", application_start_date: "2099-01-01", street_number: "905", street_prefix: "W",
    street_name: "HOWARD", street_type: "LN", description_of_work: "a hotel", latitude: "30.4", longitude: "-97.6",
  })?.project).toMatchObject({ id: "plan-13632353", address: "905 West Howard Lane" });
});

it("reads the highways of Texas", () => {
  expect(siteAddress("7820 N IH 35 SVRD NB")).toBe("7820 North IH 35");
  expect(siteAddress("9717 E US 290 HWY SVRD WB")).toBe("9717 East US 290");
  expect(siteAddress("2207 GARDEN ST--DEMO")).toBe("2207 Garden Street");
});

it("links to the table a record is in, without names", () => {
  expect(projectSourceUrl({ id: "plan-13632353" })).toContain("/d/mavg-96ck/");
  expect(projectSourceUrl({ id: "2025-161608 BP" })).toContain("/d/3syk-w9eu/");
  expect(projectSourceUrl({ id: "plan-13632353" })).not.toMatch(/applicant|owner/);
});
