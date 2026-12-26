import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  APNO: "P26-01558", WORKTYPE: "ProdHome", BLDGAPPLSTATUS: "Issued", ISSDTTM: Date.UTC(2026, 9, 20), STNO: 9956, PREDIR: null, STNAME: "DAISY CHAIN",
  SUFFIX: "ST", POSTDIR: null, CODE_ANALYSIS: null, MISC_FEES: null,
};

it("reads a permit and looks up where it is", () => {
  const spots = new Map([["9956 Daisy Chain Street", { lat: 36.331865, lon: -115.322797 }]]);
  expect(readPermit(row, spots)?.project).toMatchObject({ address: "9956 Daisy Chain Street", homes: 1, permittedOn: "2026-10-20", lat: 36.331865 });
  expect(readPermit(row, new Map())).toBeNull();
});

it("tells whole buildings from patios and refits", () => {
  const building = { ...row, WORKTYPE: "Building" };
  expect(kindOf({ ...building, CODE_ANALYSIS: "OCCDESC Offices etc. - Complete" })).toBe("new_building");
  expect(kindOf({ ...building, CODE_ANALYSIS: "OCCDESC Standard Shell - Non-Highrise" })).toBe("new_building");
  expect(kindOf({ ...building, CODE_ANALYSIS: "OCCDESC Single-Family Custom" })).toBe("new_building");
  expect(kindOf({ ...building, CODE_ANALYSIS: "OCCDESC Single-Family Casita without Kitchen" })).toBeNull();
  expect(kindOf({ ...building, MISC_FEES: "BLDGANALYSIS | DESCRIPTION 3E_025 | DEMOLITION" })).toBe("demolition");
  expect(kindOf({ ...building, MISC_FEES: "BLDGANALYSIS | DESCRIPTION 3E_156 | KIOSK" })).toBeNull();
});

it("follows the status and links without the owner", () => {
  expect(stageOf({ BLDGAPPLSTATUS: "Closed" })).toBe("finished");
  expect(stageOf({ BLDGAPPLSTATUS: "Cancelled" })).toBeNull();
  expect(projectSourceUrl({ id: row.APNO })).not.toMatch(/OWNER|APPLICANT|CONTACT/);
});
