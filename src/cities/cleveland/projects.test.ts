import { expect, it } from "vitest";
import { homesOf, kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  PERMIT_ID: "BRB26-034420", PERMIT_TYPE: "Construction Project", PERMIT_SUBTYPE: "Building Permits", JOB_DESCRIPTION: "New Building", USE_GROUP_1: "",
  PRIMARY_ADDRESS: "4023 BURTON CT, CLEVELAND, OH, 44113", FILE_DATE: Date.UTC(2026, 6, 1), ISSUE_DATE: Date.UTC(2026, 8, 1), CURRENT_TASK: "Inspection",
  CURRENT_TASK_STATUS: "Inspection Pending", WORK_DESCRIPTION: "ERECT 3 STORY FEE SIMPLE TOWNHOME WITH ATTACHED GARAGE PER PLAN.", DW_Neighborhood: "Ohio City",
};

it("reads a permit", () => {
  expect(readPermit(row, { x: -81.713, y: 41.47926 })?.project).toMatchObject({
    address: "4023 Burton Court", floors: 3, stage: "approved_to_build", area: ["Ohio City"], permittedOn: "2026-09-01",
  });
});

it("follows the steps", () => {
  expect(stageOf({ ...row, ISSUE_DATE: null }, "2023-12-25")).toBe("proposed");
  expect(stageOf({ ...row, CURRENT_TASK: "Closure", CURRENT_TASK_STATUS: "Permit Closed" })).toBe("finished");
  expect(stageOf({ ...row, CURRENT_TASK: "Closure", CURRENT_TASK_STATUS: "Discard" })).toBeNull();
  expect(stageOf({ ...row, PERMIT_SUBTYPE: "Residential", ISSUE_DATE: Date.UTC(2020, 0, 1) })).toBe("finished");
});

it("skips the remarks before the work itself", () => {
  const remarks = "CONDITIONALLY APPROVED PENDING ROOF TRUSS SPECS FOR GARAGE & DWELLING. ERECT NEW 2 STORY FRAME SINGLE FAMILY RESIDENCE";
  expect(kindOf({ JOB_DESCRIPTION: "New Building", WORK_DESCRIPTION: remarks })).toBe("new_building");
  expect(kindOf({ JOB_DESCRIPTION: "New Construction", WORK_DESCRIPTION: "ERECT DETACHED GARAGE FOR DWELLING" })).toBeNull();
  expect(homesOf({ USE_GROUP_1: "Two Family", WORK_DESCRIPTION: "" })).toBe(2);
  expect(projectSourceUrl({ id: row.PERMIT_ID })).not.toMatch(/CONTRA|WORK_DESCRIPTION/);
});
