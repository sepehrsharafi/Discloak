import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  B1_ALT_ID: "NEWR2650172", B1_PER_SUB_TYPE: "Structural", SITE_ADDRESS: "1368 NEIL AVE", PERMIT_STATUS: "Permit Issued", ISSUED_DT: Date.UTC(2026, 11, 23),
  VALUE_DESC: "Single Family Houses Detached", UNITS: 1,
};
const spot = { x: -83.013263, y: 39.989384 };

it("reads a permit", () => {
  expect(readPermit(row, spot)?.project).toMatchObject({ address: "1368 Neil Avenue", homes: 1, permittedOn: "2026-12-23" });
  expect(readPermit({ ...row, VALUE_DESC: "Stores and Customer Services" }, spot)?.project.homes).toBeUndefined();
});

it("follows the status", () => {
  expect(stageOf({ PERMIT_STATUS: "Final Inspection Approved" })).toBe("finished");
  expect(stageOf({ PERMIT_STATUS: "Certificate of Occupancy Issued" })).toBe("finished");
  expect(stageOf({ PERMIT_STATUS: "Expired Permit" })).toBeNull();
});

it("leaves out what is no building", () => {
  expect(kindOf({ ...row, VALUE_DESC: "Structures Other Than Buildings" })).toBeNull();
  expect(kindOf({ B1_PER_SUB_TYPE: "Demolition", VALUE_DESC: "All Other Buildings and Structures Demolition" })).toBe("demolition");
  expect(projectSourceUrl({ id: row.B1_ALT_ID })).not.toContain("APPLICANT");
});
