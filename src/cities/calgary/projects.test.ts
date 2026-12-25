import { describe, expect, it } from "vitest";
import {
  homesInDevelopment, kindOfBuilding, kindOfDevelopment, projectSourceUrl, siteAddress, stageOfBuilding, stageOfDevelopment, toProject,
} from "./projects";

describe("stageOfBuilding", () => {
  it("follows the permit status", () => {
    expect(stageOfBuilding({ statuscurrent: "Pre Backfill Phase", issueddate: "2026-01-01" })).toBe("approved_to_build");
    expect(stageOfBuilding({ statuscurrent: "Pending Plans Review" })).toBe("proposed");
    expect(stageOfBuilding({ statuscurrent: "Hold - Prescreen Review" })).toBe("on_hold");
    expect(stageOfBuilding({ statuscurrent: "Completed", issueddate: "2025-01-01" })).toBe("finished");
    expect(stageOfBuilding({ statuscurrent: "Suspended-Expired" })).toBeNull();
  });
});

describe("stageOfDevelopment", () => {
  const today = "2026-12-24";

  it("tells an approval from an application", () => {
    expect(stageOfDevelopment({ statuscurrent: "In Circulation" }, today)).toBe("proposed");
    expect(stageOfDevelopment({ statuscurrent: "Pending Release", decision: "Approval" }, today)).toBe("plans_approved");
    expect(stageOfDevelopment({ statuscurrent: "Pending Appeal", decision: "Approval" }, today)).toBe("proposed");
    expect(stageOfDevelopment({ statuscurrent: "Refused", decision: "Refusal" }, today)).toBeNull();
  });

  it("lets an approval run out", () => {
    const released = { statuscurrent: "Released", decision: "Approval" };
    expect(stageOfDevelopment({ ...released, mustcommencedate: "2025-06-13" }, today)).toBeNull();
    expect(stageOfDevelopment({ ...released, mustcommencedate: "2028-05-14" }, today)).toBe("plans_approved");
  });
});

describe("kindOfBuilding", () => {
  const commercial = { permittype: "Commercial / Multi Family Project", workclass: "New" };

  it("keeps rowhouses with suites, not basements", () => {
    const rowhouse = { ...commercial, permitclass: "1706 - Rhs Rowhouse", housingunits: "3" };
    expect(kindOfBuilding({ ...rowhouse, description: "3 plex rowhouse w/ undeveloped basements" })).toBe("new_building");
    expect(kindOfBuilding({ ...rowhouse, description: "New Secondary Suite", housingunits: "1" })).toBeNull();
  });

  it("drops tents, portables and accessory buildings", () => {
    expect(kindOfBuilding({ ...commercial, permitclass: "7103 - Special Function - Class 1" })).toBeNull();
    expect(kindOfBuilding({ ...commercial, permitclass: "5111 - School, Separate", description: "Portable Classrooms" })).toBeNull();
    expect(kindOfBuilding({ ...commercial, permitclass: "1599 - Apt Accessory Building" })).toBeNull();
  });

  it("only counts large additions", () => {
    const addition = { ...commercial, workclass: "Addition", permitclass: "5114 - School, Other" };
    expect(kindOfBuilding({ ...addition, estprojectcost: "12136163" })).toBe("conversion");
    expect(kindOfBuilding({ ...addition, estprojectcost: "50000" })).toBeNull();
  });
});

describe("kindOfDevelopment", () => {
  const multiFamily = "Residential - Multi-Family";

  it("needs a building among the new uses", () => {
    expect(kindOfDevelopment({ category: multiFamily, description: "NEW: TOWNHOUSE (1 BUILDING), SECONDARY SUITE (4 SUITES)" })).toBe("new_building");
    expect(kindOfDevelopment({ category: multiFamily, description: "NEW: ACCESSORY RESIDENTIAL BUILDING (GARAGE)" })).toBeNull();
    expect(kindOfDevelopment({ category: multiFamily, description: "REVISION: MULTI-RESIDENTIAL DEVELOPMENT (9 BUILDINGS)" })).toBeNull();
  });

  it("counts a suite behind a house, not one in its basement", () => {
    const category = "Residential - Secondary Suite";
    expect(kindOfDevelopment({ category, description: "NEW: ACCESSORY RESIDENTIAL BUILDING (GARAGE), BACKYARD SUITE" })).toBe("new_building");
    expect(kindOfDevelopment({ category, description: "NEW: SECONDARY SUITE (BASEMENT)" })).toBeNull();
  });
});

describe("homesInDevelopment", () => {
  it("reads units or the kind of house", () => {
    expect(homesInDevelopment("NEW: DWELLING UNIT (1 BUILDING, 88 UNITS)")).toBe(88);
    expect(homesInDevelopment("NEW: SEMI-DETACHED DWELLING, SECONDARY SUITE (BASEMENT - 2)")).toBe(2);
    expect(homesInDevelopment("NEW: SEMI-DETACHED DWELLING (2 BUILDINGS)")).toBeUndefined();
    expect(homesInDevelopment("NEW: ROWHOUSE BUILDING (1 BUILDING)")).toBeUndefined();
  });
});

describe("toProject", () => {
  const development = {
    id: "DP2024-1", kind: "new_building" as const, stage: "plans_approved" as const, isDevelopment: true,
    applied: "2024-03-01", addresses: ["10 1 ST SW"], cost: 0, lat: 51, lon: -114,
  };
  const building = {
    ...development, id: "BP2025-1", stage: "approved_to_build" as const, isDevelopment: false,
    applied: "2025-02-01", issued: "2025-05-01", homes: 40, cost: 9_000_000,
  };

  it("lets the building permit speak for the site, with the first filing date", () => {
    expect(toProject([development, building])).toMatchObject({
      id: "BP2025-1", stage: "approved_to_build", homes: 40, filedOn: "2024-03-01", permittedOn: "2025-05-01",
    });
  });

  it("describes only the buildings still to come", () => {
    const finished = { ...building, id: "BP2025-0", stage: "finished" as const, completed: "2026-01-01", homes: 100 };
    expect(toProject([finished, building])?.homes).toBe(40);
  });

  it("does not revive an approval that was already built", () => {
    const finished = { ...building, stage: "finished" as const, completed: "2020-01-01" };
    expect(toProject([development, finished])).toBeNull();
  });
});

it("links to a table with one record and no names", () => {
  expect(projectSourceUrl({ id: "DP2026-00001" })).toMatch(/^https:\/\/data\.calgary\.ca\/d\/6933-unw5\/explore\/query\/.+%27DP2026-00001%27\/page\/filter$/);
  expect(projectSourceUrl({ id: "BP2026-00001" })).toContain("/d/c2es-76ed/explore/");
  for (const id of ["DP2026-00001", "BP2026-00001"]) expect(projectSourceUrl({ id })).not.toMatch(/applicant|contractor/);
});

it("siteAddress drops units and building letters", () => {
  expect(siteAddress("#401 20 SAGE MEADOWS LD NW")).toBe("20 SAGE MEADOWS LD NW");
  expect(siteAddress("2934B 25 AV SW")).toBe("2934 25 AV SW");
});
