import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  permit_number: "PMT26-22510", property_address: "17 W UNIVERSITY DR", status: "In Review", type_of_work: "Multi-Family Residential", opened_date: "2026-12-18T00:00:00.000",
  description_of_work: "NO Expedite Fees Applicable- 62-unit multi-family senior living, new construction apartments.", number_of_dwelling_units: "62",
  latitude: "33.421994", longitude: "-111.832278",
};

it("reads an application", () => {
  expect(readPermit(row)?.project).toMatchObject({ address: "17 West University Drive", homes: 62, filedOn: "2026-12-18" });
});

it("follows the status", () => {
  expect(stageOf({ status: "Revisions Required", opened_date: "2026-01-01" }, "2023-12-25")).toBe("proposed");
  expect(stageOf({ status: "Ready to Issue", opened_date: "2026-01-01" }, "2023-12-25")).toBe("plans_approved");
  expect(stageOf({ status: "Issued" })).toBe("approved_to_build");
  expect(stageOf({ status: "C of O Issued" })).toBe("finished");
});

it("leaves out work on apartments that stand already", () => {
  expect(kindOf({ type_of_work: "Multi-Family Residential", description_of_work: "Add washer/dryer draining for 4 units" })).toBeNull();
  expect(kindOf({ type_of_work: "Single Family (Detached)" })).toBe("new_building");
  expect(projectSourceUrl({ id: row.permit_number })).not.toMatch(/contractor|description/);
});
