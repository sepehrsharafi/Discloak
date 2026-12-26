import { expect, it } from "vitest";
import { parseCsv, readCsv } from "../shared/csv";
import { homesOf, kindOf, projectSourceUrl, type Row, stageOf, readPermit } from "./projects";

const row: Row = {
  APPROVAL_ID: "PMT-3323380", APPROVAL_TYPE: "Building Permit", APPROVAL_STATUS: "Issued", APPROVAL_CREATE_DATE: "2024-11-15",
  APPROVAL_SCOPE: "For proposed (N) 4-story, 16-unit MDU building on (E) residential lot. BC CODE 1051.", APPROVAL_ISSUE_DATE: "2026-06-12",
  APPROVAL_STORIES: "4.00000", APPROVAL_ADU_TOTAL: "0", PROJECT_TITLE: "4555/Ohio", JOB_BC_CODE_DESCRIPTION: "Five or More Family Apt",
  GIS_ADDRESS: "4555 Ohio St, San Diego, CA 92116", GIS_LATITUDE: "32.7602", GIS_LONGITUDE: "-117.1288",
};

it("reads a permit", () => {
  expect(readPermit(row)?.project).toMatchObject({
    address: "4555 Ohio Street", floors: 4, homes: 16, stage: "approved_to_build", filedOn: "2024-11-15", permittedOn: "2026-06-12",
  });
  expect(readPermit({ ...row, PROJECT_TITLE: "Test Project" })).toBeNull();
  expect(readPermit({ ...row, GIS_ADDRESS: "2302 Palm (SB) Av, San Diego, CA" })?.project.address).toBe("2302 Palm Avenue");
});

it("follows the status, and drops old applications", () => {
  const open = { APPROVAL_STATUS: "Opened", APPROVAL_ISSUE_DATE: "", APPROVAL_CREATE_DATE: "2026-01-01" };
  expect(stageOf(open, "2023-12-25")).toBe("proposed");
  expect(stageOf({ ...open, APPROVAL_CREATE_DATE: "2022-01-01" }, "2023-12-25")).toBeNull();
  expect(stageOf({ ...open, APPROVAL_STATUS: "Approved Upon Final Payment" }, "2023-12-25")).toBe("plans_approved");
  expect(stageOf({ ...open, APPROVAL_STATUS: "Cancelled Application Expired" }, "2023-12-25")).toBeNull();
});

it("counts a home behind a house, but not one made out of a garage", () => {
  const extra = { ...row, JOB_BC_CODE_DESCRIPTION: "Add/Alt Companion Unit/Acc Apt" };
  expect(kindOf({ ...extra, APPROVAL_SCOPE: "New Detached 2-story ADU for an Existing SDU." })).toBe("new_building");
  expect(kindOf({ ...extra, APPROVAL_SCOPE: "For converting an (E) detached garage into a (N) ADU" })).toBeNull();
  expect(kindOf({ ...row, JOB_BC_CODE_DESCRIPTION: "Office/Bank/Professional Bldg", APPROVAL_SCOPE: "New wireless DAS facility in building" })).toBeNull();
});

it("reads the text where the kind of building is missing", () => {
  const blank = (APPROVAL_SCOPE: string) => kindOf({ ...row, JOB_BC_CODE_DESCRIPTION: "", APPROVAL_SCOPE });
  expect(blank("For proposed mixed-use high-rise building including subterranean parking.")).toBe("new_building");
  expect(blank("Combination Building permit for 2 new units with roof top Solar PV")).toBe("new_building");
  expect(blank("Permit for new Electric Vehicle Charging System to an existing Chevron station")).toBeNull();
  expect(blank("Repair and Replace footing of existing restaurant.")).toBeNull();
});

it("does not take a paragraph of the building code for homes", () => {
  expect(homesOf({ JOB_BC_CODE_DESCRIPTION: "Five or More Family Apt", APPROVAL_SCOPE: "New apartments. BC CODE 1051 units" })).toBeUndefined();
  expect(homesOf({ JOB_BC_CODE_DESCRIPTION: "One Family Detached", APPROVAL_SCOPE: "Phase 9" })).toBe(1);
});

it("links to a page of its own where the permit has one", () => {
  expect(projectSourceUrl({ id: "2593631" })).toBe("https://opendsd.sandiego.gov/Web/Approvals/Details/2593631");
  expect(projectSourceUrl({ id: "PMT-3323380" })).toBe("https://data.sandiego.gov/datasets/development-permits/");
});

it("reads the last row, also without a line break behind it", () => {
  expect(parseCsv("a,b\n1,2\n3,4")).toEqual([{ a: "1", b: "2" }, { a: "3", b: "4" }]);
  expect(parseCsv("\uFEFFa;b\r\n1;\"2;\"\"x\"\"\"\r\n", ";")).toEqual([{ a: "1", b: '2;"x"' }]);
});

it("readCsv copes with quotes, commas and breaks, wherever a chunk ends", async () => {
  async function* chunks() {
    yield 'a,b\r\n"one, t';
    yield 'wo","say ""hi""\nthere"\r\nplain,"x"';
    yield '"y"\n';
  }
  const rows = [];
  for await (const read of readCsv(chunks())) rows.push(read);
  expect(rows).toEqual([{ a: "one, two", b: 'say "hi"\nthere' }, { a: "plain", b: 'x"y' }]);
});
