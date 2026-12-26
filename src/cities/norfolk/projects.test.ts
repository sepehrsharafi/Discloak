import { expect, it } from "vitest";
import { homesOf, kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  permit_number: "B26-01684", type: "Building", work_type: "New", use_class: "Residential", use_type: "One/Two Family Dwelling", use_group: "R-5\tSingle Family Residence",
  status: "Issued", address: "326 W 29TH STREET", application_date: "2026-06-10T00:00:00.000", issue_date: "2026-07-30T00:00:00.000",
};
const spot = { lat: 36.87466, lon: -76.29 };

it("reads a permit and looks up where it is", () => {
  expect(readPermit(row, () => spot)?.project).toMatchObject({ address: "326 West 29th Street", homes: 1, filedOn: "2026-06-10", permittedOn: "2026-07-30", ...spot });
  expect(readPermit(row, () => undefined)).toBeNull();
});

it("follows the status", () => {
  const filed = { application_date: "2026-11-23" };
  expect(stageOf({ ...filed, status: "Additional Information Required" }, "2023-12-25")).toBe("proposed");
  expect(stageOf({ ...filed, status: "Reviews complete" }, "2023-12-25")).toBe("plans_approved");
  expect(stageOf({ ...filed, status: "Cancelled" }, "2023-12-25")).toBeNull();
  expect(stageOf({ ...row, status: "C/O Issued" })).toBe("finished");
});

it("leaves out garages and whatever a commercial permit does not say", () => {
  expect(kindOf({ ...row, use_group: "U\tCarports/Private garage/sheds" })).toBeNull();
  expect(kindOf({ ...row, use_class: "Commercial", use_type: "Commercial", use_group: undefined })).toBeNull();
  expect(kindOf({ ...row, use_class: "Commercial", use_type: "Commercial", use_group: "S-1\tModerate hazard" })).toBe("new_building");
  expect(homesOf({ use_group: "R-5 D\tDuplex", use_type: "One/Two Family Dwelling" })).toBe(2);
  expect(projectSourceUrl({ id: row.permit_number })).toContain("fahm-yuh4");
});
