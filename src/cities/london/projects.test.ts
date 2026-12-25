import { expect, test } from "vitest";
import { projectSourceUrl } from "./projects";

test("a project links to the council's own page where that is possible", () => {
  expect(projectSourceUrl({ id: "Southwark-23_AP_3487" })).toBe(
    "https://planning.southwark.gov.uk/online-applications/PLAN/23/AP/3487",
  );
  expect(projectSourceUrl({ id: "Tower_Hamlets-PA_22_00591_A1" })).toBe(
    "https://development.towerhamlets.gov.uk/online-applications/PLAN/PA/22/00591/A1",
  );
});

test("everywhere else it links to the record in the datahub", () => {
  const url = new URL(projectSourceUrl({ id: "Barking_&_Dagenham-24_00387_FULL" }));
  expect(decodeURIComponent(url.pathname)).toBe("/api-guest/applications/_source/Barking_&_Dagenham-24_00387_FULL");
  expect(url.searchParams.get("_source_includes")).not.toContain("developer");
});
