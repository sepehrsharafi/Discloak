import { describe, expect, it } from "vitest";
import { fromPermit, fromPlan, kindOfPermit, projectSourceUrl, stageOfPermit, stageOfPlan } from "./projects";

const permit = {
  permit_number: "202607094805", permit_type: "1", status: "filed", filed_date: "2026-08-26", last_permit_activity_date: "2026-12-18",
  street_number: "198", street_name: "Alemany", street_suffix: "Bl", number_of_proposed_stories: "6", proposed_units: "243.0",
  neighborhoods_analysis_boundaries: "Castro/Upper Market", location: { coordinates: [-122.45, 37.72] as [number, number] },
};

it("tells the stages of permits and plans apart", () => {
  expect(stageOfPermit({ status: "issued" })).toBe("approved_to_build");
  expect(stageOfPermit({ status: "reinstated" })).toBe("proposed");
  expect(stageOfPermit({ status: "withdrawn" })).toBeNull();
  expect(stageOfPlan({ record_status: "Closed - Approval Ltr Issued" })).toBe("plans_approved");
  expect(stageOfPlan({ record_status: "Under Review" })).toBe("proposed");
  expect(stageOfPlan({ record_status: "Closed" })).toBeNull();
  expect(stageOfPlan({ record_status: "Closed - Withdrawn" })).toBeNull();
});

it("only counts conversions that add several homes", () => {
  expect(kindOfPermit({ permit_type: "3", existing_units: "0", proposed_units: "8" })).toBe("conversion");
  expect(kindOfPermit({ permit_type: "3", existing_units: "240", proposed_units: "241" })).toBeNull();
});

describe("fromPermit", () => {
  it("reads a permit", () => {
    expect(fromPermit(permit, "2023-12-25")?.project).toMatchObject({
      address: "198 Alemany Boulevard", floors: 6, homes: 243, stage: "proposed", area: ["Castro", "Upper Market"],
    });
  });

  it("knows the street types only permits use", () => {
    expect(fromPermit({ ...permit, street_name: "Hawthorne", street_suffix: "Tr" }, "2023-12-25")?.project.address).toBe("198 Hawthorne Terrace");
  });

  it("drops a permit that has been quiet for years", () => {
    expect(fromPermit({ ...permit, last_permit_activity_date: "2019-01-01" }, "2023-12-25")).toBeNull();
  });
});

it("places a plan on its piece of land and ties it to its permits", () => {
  const spots = new Map([["lot 4224098", { lat: 37.75, lon: -122.39 }]]);
  const plan = {
    record_id: "2025-011975PRJ", record_status: "Closed - Approval Ltr Issued", project_address: "249 PENNSYLVANIA AVE 94107",
    block: "4224", lot: "098", open_date: "2025-12-22", close_date: "2026-05-01", building_permits: "202609097830", number_of_units_prop: "127",
  };
  expect(fromPlan(plan, spots, "2023-12-25")).toMatchObject({
    keys: ["249 Pennsylvania Avenue, San Francisco", "permit 202609097830"],
    project: { address: "249 Pennsylvania Avenue", homes: 127, stage: "plans_approved", lat: 37.75 },
  });
  expect(fromPlan(plan, new Map(), "2023-12-25")).toBeNull();
});

it("links plans and permits to their own records", () => {
  expect(projectSourceUrl({ id: "2025-011975PRJ" })).toBe("https://sfplanninggis.org/pim?search=2025-011975PRJ");
  expect(projectSourceUrl({ id: "202607094805" })).not.toContain("description");
});
