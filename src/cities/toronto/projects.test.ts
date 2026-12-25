import { describe, expect, test } from "vitest";
import { type ApplicationRow, kindOfApplication, stageOfApplication } from "./applications";
import { fromGrid } from "./grid";
import { isEarlyStart, kindOfPermit, type PermitRow, stageOfPermit } from "./permits";
import { mainAddress, mergeSteps, projectSourceUrl } from "./projects";

const permit = (change: Partial<PermitRow>) =>
  ({ PERMIT_NUM: "25 100000 BLD", WORK: "New Building", STRUCTURE_TYPE: "Apartment Building", DESCRIPTION: "", ...change }) as PermitRow;

describe("building permits", () => {
  test.each([
    ["Inspection", "2025-01-01", "approved_to_build"],
    ["Work Not Started", "2025-01-01", "approved_to_build"],
    ["Under Review ", null, "proposed"],
    ["Not Started", null, "proposed"],
    ["Application On Hold", null, "on_hold"],
    ["Work Suspended", "2025-01-01", "on_hold"],
    ["Revocation Pending", "2023-01-01", null],
    ["Refusal Notice", null, null],
    ["Pending Cancellation", null, null],
  ])("%s", (STATUS, ISSUED_DATE, stage) => expect(stageOfPermit({ STATUS, ISSUED_DATE })).toBe(stage));

  test("whole buildings count, site offices and garages do not", () => {
    expect(kindOfPermit(permit({ DWELLING_UNITS_CREATED: "120" }))).toBe("new_building");
    expect(kindOfPermit(permit({ STRUCTURE_TYPE: "Office", DESCRIPTION: "Temporary site office trailers" }))).toBeNull();
    expect(kindOfPermit(permit({ STRUCTURE_TYPE: "SFD Garages", DESCRIPTION: "New detached garage" }))).toBeNull();
    expect(kindOfPermit(permit({ WORK: "New Laneway / Rear Yard Suite", DESCRIPTION: "New two storey garden suite" }))).toBe("new_building");
    expect(kindOfPermit(permit({ WORK: "New Laneway / Rear Yard Suite", DESCRIPTION: "Convert existing garage to a garden suite" }))).toBeNull();
  });

  test("a demolition takes down a whole building", () => {
    const demolition = (DESCRIPTION: string) => kindOfPermit(permit({ WORK: "Demolition", DESCRIPTION }));
    expect(demolition("Demolish existing dwelling and detached garage")).toBe("demolition");
    expect(demolition("Demolish detached garage")).toBeNull();
    expect(demolition("The building will be partially demolished")).toBeNull();
  });

  test("only big conversions count", () => {
    const work = { WORK: "Interior Alterations", CURRENT_USE: "Sfd", PROPOSED_USE: "Fourplex" };
    expect(kindOfPermit(permit({ ...work, DWELLING_UNITS_CREATED: "4" }))).toBe("conversion");
    expect(kindOfPermit(permit({ ...work, DWELLING_UNITS_CREATED: "1" }))).toBeNull();
    expect(kindOfPermit(permit({ WORK: "Addition(s) ", INDUSTRIAL: 3000 }))).toBe("conversion");
    expect(kindOfPermit(permit({ WORK: "Addition(s) ", INDUSTRIAL: 90 }))).toBeNull();
  });

  test("a foundation permit lets a building start early, a shoring permit does not", () => {
    expect(isEarlyStart(permit({ WORK: "Partial Permit - Foundation" }))).toBe(true);
    expect(isEarlyStart(permit({ WORK: "Partial Permit - Shoring" }))).toBe(false);
  });
});

describe("planning applications", () => {
  test.each([
    ["Under Review ", "proposed"],
    ["OMB Appeal", "proposed"],
    ["Council Approved", "plans_approved"],
    ["NOAC Issued", "plans_approved"],
    ["Closed", null],
    ["Refused", null],
    ["Appeal Dismissed", null],
  ])("%s", (status, stage) => expect(stageOfApplication(status)).toBe(stage));

  test.each([
    ["Proposed 12-storey residential building containing 282 residential units", "new_building"],
    ["Site Plan Approval for a new library building", "new_building"],
    ["Adaptive reuse of the existing 15-storey office building into 331 rental apartment units", "conversion"],
    ["Lifting of the H Symbol", null],
    ["Zoning By-law Application to permit a temporary concrete plant", null],
    ["A 650 square metre addition to the existing building", null],
  ])("%s", (text, kind) => expect(kindOfApplication(text)).toBe(kind));
});

test("a site keeps its address, whatever order the city lists them in", () => {
  const rows = [["0", "MAIN", "1"], ["7", "SIDE", "1"], ["112", "MAIN", "1"], ["98", "MAIN", "1"], ["96", "MAIN", null]].map(
    ([STREET_NUM, STREET_NAME, X]) => ({ STREET_NUM, STREET_NAME, X, Y: X }) as ApplicationRow,
  );
  expect(mainAddress(rows)).toMatchObject({ STREET_NUM: "98", STREET_NAME: "MAIN" });
  expect(mainAddress(rows.toReversed())).toBe(mainAddress(rows));
});

describe("steps of one site", () => {
  type Permit = Parameters<typeof mergeSteps>[0][number];
  type Application = Parameters<typeof mergeSteps>[1][number];

  const building = (change: Partial<Permit["project"]> = {}, mentions = ""): Permit => ({
    project: { id: "25 100000 BLD", kind: "new_building", stage: "proposed", address: "12 Main Street", ...change },
    ward: "10", addresses: ["12 MAIN ST"], mentions,
  });
  const application = (id: string, sitePlan: boolean, change: Partial<Permit["project"]> = {}, addresses = ["10 MAIN ST", "12 MAIN ST"]): Application => ({
    project: { id, kind: "new_building", stage: "proposed", address: "10 Main Street", ...change },
    ward: "10", addresses, mentions: "", folder: `22 ${id}`, sitePlan,
  });

  test("only the last step stays, with what the earlier ones knew", () => {
    const steps = mergeSteps([building()], [application("100001", true, { floors: 30, stage: "plans_approved" }), application("100002", false, { homes: 400 })]);
    expect(steps.map(({ project }) => project)).toEqual([
      expect.objectContaining({ id: "25 100000 BLD", stage: "plans_approved", floors: 30, homes: 400 }),
    ]);
  });

  test("a site plan keeps its own stage after a rezoning", () => {
    const steps = mergeSteps([], [application("100002", false, { stage: "plans_approved" }), application("100001", true)]);
    expect(steps.map(({ project }) => [project.id, project.stage])).toEqual([["100001", "proposed"]]);
  });

  test("a permit can name the plan it belongs to", () => {
    const elsewhere = application("100003", true, {}, ["99 SIDE RD"]);
    expect(mergeSteps([building({}, "See also 22 100003 STE 10 SA")], [elsewhere])).toHaveLength(1);
    expect(mergeSteps([building()], [elsewhere])).toHaveLength(2);
  });

  test("a demolition does not replace the plan for the same site", () => {
    expect(mergeSteps([building({ kind: "demolition" })], [application("100001", true)])).toHaveLength(2);
  });
});

test("old grid coordinates land on the right address", () => {
  // 60 Singer Court, which the city's map places here.
  const { lat, lon } = fromGrid(315321.963, 4847597.165);
  expect(lat).toBeCloseTo(43.770258, 5);
  expect(lon).toBeCloseTo(-79.369108, 5);
});

describe("public records", () => {
  const address = "333 College Street";

  test("an application opens its page on the city's site", () => {
    expect(projectSourceUrl({ id: "5695328-440298", address })).toBe(
      "https://www.toronto.ca/city-government/planning-development/application-details/?id=5695328&pid=440298&title=333-College-Street",
    );
  });

  test("other records leave out the columns with names", () => {
    expect(projectSourceUrl({ id: "23 136130 BLD", address })).not.toMatch(/BUILDER|DESCRIPTION/);
    expect(projectSourceUrl({ id: "5695328", address })).not.toMatch(/CONTACT|DESCRIPTION/);
  });
});
