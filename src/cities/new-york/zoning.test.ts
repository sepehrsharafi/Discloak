import { describe, expect, test } from "vitest";
import type { StoredProject } from "../types";
import { projectSourceUrl } from "./projects";
import { type BuildingFiling, hasBeenFiled, homesOf, kindOfZoning, sitesIn, stageOfZoning, toProject, type ZoningRow } from "./zoning";

const brief =
  "A zoning map amendment is being sought by Jane Doe to facilitate a new 27-story, approximately 252,409 SF building with " +
  "357 dwelling units (including 89 income-restricted units) at 156-166 Bowery in Manhattan Community District 2.";
const row = (change: Partial<ZoningRow> = {}): ZoningRow => ({
  project_id: "2026M0108",
  project_name: "156-166 Bowery Rezoning",
  project_status: "Active",
  public_status: "Filed",
  app_filed_date: "2026-05-01T00:00:00.000",
  project_brief: brief,
  ...change,
});
const spot = { lat: 40.7203, lon: -73.9939, lotId: "1004780032", address: "156-166 Bowery" };

describe("the stage of a zoning application", () => {
  const stage = (change: Partial<ZoningRow>) => stageOfZoning(row(change), "2022-12-25");

  test("follows the city's own words", () => {
    expect(stage({})).toBe("proposed");
    expect(stage({ project_status: "On-Hold" })).toBe("on_hold");
    expect(stage({ project_status: "Complete", public_status: "Completed", approval_date: "2025-02-13" })).toBe("plans_approved");
  });

  test("leaves out what was withdrawn, never approved or long ago", () => {
    expect(stage({ project_status: "Withdrawn-Other", approval_date: "2025-02-13" })).toBeNull();
    expect(stage({ project_status: "Complete", public_status: "Completed" })).toBeNull();
    expect(stage({ project_status: "Complete", public_status: "Completed", approval_date: "2019-02-13" })).toBeNull();
    expect(stage({ app_filed_date: "2015-02-13" })).toBeNull();
  });
});

describe("what a zoning application is about", () => {
  test.each([
    [brief, "new_building"],
    ["Seeking an authorization to facilitate development of four new detached single-family homes.", "new_building"],
    ["An authorization to facilitate the conversion of a 5-story building to a 14-story development (143 DUs, 36 MIH).", "conversion"],
    ["An action to facilitate a 13-story mixed-use development (conversion and enlargement), including 640 units.", "conversion"],
    ["An authorization to facilitate the enlargement of a single-family residence.", null],
    ["An action to facilitate an open air café at 15 Cliff Street.", null],
    ["An authorization to facilitate a new 15-space parking garage in an existing residential development.", null],
    ["Site selection to facilitate acquisition of an existing, vacant, two-story building.", null],
    ["A certification to allow the reduction of the existing plaza.", null],
  ])("%s", (text, kind) => expect(kindOfZoning(text)).toBe(kind));

  test.each([
    [brief, 357],
    ["to facilitate a new building (53 DUs, 100% affordable senior housing)", 53],
    ["to facilitate a new development (257 units; 64 income restricted)", 257],
    ["to facilitate a new building with 168 units with approximately 43 income-restricted units", 168],
    ["to facilitate a new development including 415 dwelling units of which approximately 113 units would be set aside for MIH", 415],
    ["to facilitate a new development, including 326 affordable units and a park", 326],
    ["in order to develop four two-family homes", 8],
    ["to facilitate a building with 375 DU and another building with 341 DU", undefined],
  ])("homes: %s", (text, homes) => expect(homesOf(text)).toBe(homes));
});

test("addresses come from the description first, then from the name", () => {
  expect(sitesIn(row(), "Manhattan")[0]).toEqual({ houseNumber: "156", street: "Bowery", address: "156-166 Bowery" });
  const [queens] = sitesIn({ project_name: "Rezoning", project_brief: "new homes at 44-17 Greenpoint Avenue in Sunnyside" }, "Queens");
  expect(queens).toEqual({ houseNumber: "44-17", street: "Greenpoint Avenue", address: "44-17 Greenpoint Avenue" });
});

test("a project keeps the facts and none of the text", () => {
  const project = toProject(row(), spot, "Manhattan");
  expect(project).toMatchObject({ id: "2026M0108", kind: "new_building", stage: "proposed", zoning: true, floors: 27, homes: 357, filedOn: "2026-05-01" });
  expect(JSON.stringify(project)).not.toContain("Doe");
});

test("the link to the record leaves out who applied and the description", () => {
  const link = decodeURIComponent(projectSourceUrl({ id: "2026M0108" }));
  expect(link).toContain("hgx4-8ukb");
  expect(link).not.toMatch(/applicant|project_brief|project_name/);
  expect(decodeURIComponent(projectSourceUrl({ id: "B00000001-I1" }))).toContain("w9ak-ipjd");
});

describe("an application that became a building filing", () => {
  const project: StoredProject = { ...toProject(row(), spot, "Manhattan")! };
  const lots = ["1004780032", "1004780033"];
  const filing = (change: Partial<BuildingFiling> = {}): BuildingFiling => ({ kind: "new_building", ...spot, filedOn: "2026-08-01", floors: 27, homes: 350, ...change });
  const away = { lat: 40.7213 };

  test("is left to that filing", () => {
    expect(hasBeenFiled(project, lots, [filing()], [])).toBe(true);
    expect(hasBeenFiled(project, lots, [filing({ ...away, lotId: "1004780033" })], [])).toBe(true);
    expect(hasBeenFiled(project, lots, [], [filing({ filedOn: "2019-01-01" })])).toBe(true);
    expect(hasBeenFiled(project, lots, [], [])).toBe(false);
  });

  test("an older, smaller plan is what it replaces, a newer one is what came of it", () => {
    expect(hasBeenFiled(project, lots, [filing({ filedOn: "2022-04-21", floors: 7, homes: undefined })], [])).toBe(false);
    expect(hasBeenFiled(project, lots, [filing({ filedOn: "2026-09-21", floors: 7, homes: undefined })], [])).toBe(true);
  });

  test("a neighbor's small house or an old building is something else", () => {
    expect(hasBeenFiled(project, lots, [filing({ ...away, lotId: "1004780033", floors: 3, homes: 2 })], [])).toBe(false);
    expect(hasBeenFiled(project, lots, [], [filing({ filedOn: "2019-01-01", floors: 18, homes: 168 })])).toBe(false);
  });
});
