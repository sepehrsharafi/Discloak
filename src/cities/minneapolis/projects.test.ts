import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  permitNumber: "BLDG1203600", permitType: "Commercial", workType: "New", occupancyType: "Comm", status: "Issued", Display: "1813 6TH ST S",
  Neighborhoods_Desc: "Cedar Riverside", dwellingUnitsNew: "0", issueDate: Date.UTC(2026, 10, 24), completeDate: null,
  comments: "construct slab on grade 2 story office building. CONST TYPE: 5b     NUMBER OF STORIES:   2   OCCUPANCY:      b",
};

it("reads a permit", () => {
  expect(readPermit(row, { x: -93.246538, y: 44.967418 })?.project).toMatchObject({
    address: "1813 6th Street South", floors: 2, homes: undefined, area: ["Cedar Riverside"], permittedOn: "2026-11-24",
  });
});

it("tells houses, conversions and sheds apart", () => {
  expect(kindOf({ ...row, permitType: "Res", occupancyType: "Accessory" })).toBeNull();
  expect(kindOf({ ...row, permitType: "Wrecking", workType: "Private", occupancyType: "SFD" })).toBe("demolition");
  expect(kindOf({ ...row, workType: "Remodel", dwellingUnitsNew: "24" })).toBe("conversion");
  expect(kindOf({ ...row, workType: "Remodel", dwellingUnitsNew: "1" })).toBeNull();
});

it("follows the status and links without the applicant", () => {
  expect(stageOf({ ...row, status: "Closed" })).toBe("finished");
  expect(stageOf({ ...row, status: "Cancelled" })).toBeNull();
  expect(projectSourceUrl({ id: row.permitNumber })).not.toMatch(/applicant|comments|fullName/);
});
