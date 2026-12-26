import { expect, it } from "vitest";
import { projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  permitnum: "BLDR-025326-2026", workclass: "Townhouse ", permitclassmapped: "Residential", statuscurrent: "Issued", originaladdress1: "7446 Eden Bush Dr",
  applieddate: Date.UTC(2026, 5, 1), issueddate: Date.UTC(2026, 7, 24), cocissueddate: null, housingunitstotal: null, numberstories: null,
  proposedworkdescription: "CHAPEL TOWNES Townhomes, 5 units, Lots 222-226, VB Construction",
};
const spot = { x: -78.517414, y: 35.84014 };

it("reads a permit", () => {
  expect(readPermit(row, spot)?.project).toMatchObject({ address: "7446 Eden Bush Drive", homes: 5, filedOn: "2026-06-01", permittedOn: "2026-08-24" });
  expect(readPermit({ ...row, workclass: "New Residential Dwelling", proposedworkdescription: null }, spot)?.project.homes).toBe(1);
});

it("follows the status", () => {
  const filed = { ...row, issueddate: null };
  expect(stageOf({ ...filed, statuscurrent: "In Review" }, "2023-12-25")).toBe("proposed");
  expect(stageOf({ ...filed, statuscurrent: "Ready for Issuance" }, "2023-12-25")).toBe("plans_approved");
  expect(stageOf({ ...filed, statuscurrent: "On Hold" }, "2023-12-25")).toBe("on_hold");
  expect(stageOf({ ...filed, statuscurrent: "Review Expired" }, "2023-12-25")).toBeNull();
  expect(stageOf({ ...row, statuscurrent: "Complete" })).toBe("finished");
});

it("links without the owner", () => {
  expect(projectSourceUrl({ id: row.permitnum })).not.toMatch(/owner|contractor/);
});
