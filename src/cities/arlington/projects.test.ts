import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  FOLDERYEAR: "26", FOLDERSEQUENCE: "100401", FOLDERTYPE: "RP", STATUSDESC: "Issued", SUBDESC: "Single-Family", WORKDESC: "New Construction",
  FOLDERNAME: "4719 STAGS LEAP LANE", FOLDERCONDITION: "2021 I-Codes / 2023 NEC\nNew Construction – SFR", InDate: Date.UTC(2026, 11, 16), ISSUEDATE: Date.UTC(2026, 11, 23),
};

it("reads a permit", () => {
  expect(readPermit(row, { x: -97.18, y: 32.72 })?.project).toMatchObject({
    id: "26-100401", address: "4719 Stags Leap Lane", homes: 1, stage: "approved_to_build", permittedOn: "2026-12-23",
  });
});

it("follows applications too", () => {
  const application = { ...row, ISSUEDATE: undefined };
  expect(stageOf({ ...application, STATUSDESC: "In Review" }, "2023-12-25")).toBe("proposed");
  expect(stageOf({ ...application, STATUSDESC: "Approved for Issue" }, "2023-12-25")).toBe("plans_approved");
  expect(stageOf({ ...row, STATUSDESC: "Finaled" })).toBe("finished");
});

it("leaves out patios and sheds", () => {
  expect(kindOf({ ...row, SUBDESC: "Patio Cover/Gazebo" })).toBeNull();
  expect(kindOf({ ...row, SUBDESC: "Utility & Miscellaneous" })).toBeNull();
  expect(kindOf({ ...row, WORKDESC: "Demolition" })).toBe("demolition");
});

it("links to the table a permit is in", () => {
  expect(projectSourceUrl({ id: "26-100401", stage: "proposed" })).toContain("/MapServer/9/");
  expect(projectSourceUrl({ id: "26-100401", stage: "approved_to_build" })).toContain("/MapServer/1/");
});
