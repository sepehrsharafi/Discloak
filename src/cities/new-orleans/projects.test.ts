import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  numstring: "26-10001-NEWC", type: "New Construction", currentstatus: "Permit Issued", address: "2122-2124 Pauger St", landuse: "Two-Family",
  description: "Construct a 1641 sq ft 2-story two family dwelling as per plans.", filingdate: "2026-01-05T00:00:00.000", issuedate: "2026-03-01T00:00:00.000",
  location_1: { latitude: "29.971264", longitude: "-90.057415" },
};

it("reads a permit", () => {
  expect(readPermit(row)?.project).toMatchObject({ address: "2122-2124 Pauger Street", homes: 2, floors: 2, permittedOn: "2026-03-01" });
});

it("follows the status", () => {
  expect(stageOf(row)).toBe("approved_to_build");
  expect(stageOf({ ...row, currentstatus: "Certificate of Occupancy" })).toBe("finished");
  expect(stageOf({ ...row, currentstatus: "VOIDED - Applicant Withdrew Permit" })).toBeNull();
  expect(stageOf({ currentstatus: "Zoning Review", filingdate: "2026-01-05" }, "2023-12-25")).toBe("proposed");
});

it("leaves out sheds and links without the owner", () => {
  expect(kindOf({ ...row, landuse: "Accessory Use" })).toBeNull();
  expect(kindOf({ type: "City IDC Demolition" })).toBe("demolition");
  expect(projectSourceUrl({ id: row.numstring })).not.toMatch(/owner|applicant|description/);
});
