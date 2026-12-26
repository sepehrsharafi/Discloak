import { expect, it } from "vitest";
import { homesOf, isBuilding, projectSourceUrl, spotIn, stageOf, readPermit } from "./projects";

const row = {
  Permit_No: "PB26-12848", Permit_Type: "Residential Building Permit", Addr_No: 2921, Direction: null, Street_Name: "8TH", Street_Suffix: "AVE",
  Street_Suffix_Dir: null, File_Date: Date.UTC(2026, 8, 10), Current_Status: "Issued", Status_Date: Date.UTC(2026, 9, 26),
  Use_Type: "Single Family Residence", Specific_Use: null, Units: "1", B1_WORK_DESC: "New Single Family Dwelling", Location_1: null,
};
const spot = { lat: 32.7, lon: -97.34 };

it("reads a permit and looks up where it is", () => {
  expect(readPermit(row, (address) => (address === "2921 8th Avenue" ? spot : undefined))?.project).toMatchObject({
    address: "2921 8th Avenue", homes: 1, stage: "approved_to_build", filedOn: "2026-09-10", permittedOn: "2026-10-26", ...spot,
  });
  expect(readPermit(row, () => undefined)).toBeNull();
  expect(readPermit({ ...row, Street_Name: "FOR REVIEW ONLY", Street_Suffix: "WAY" }, () => spot)).toBeNull();
  expect(spotIn({ Location_1: "(32.73028852925377, -97.369505002339551)" })).toEqual({ lat: 32.730289, lon: -97.369505 });
});

it("follows the status", () => {
  const filed = { File_Date: Date.UTC(2026, 0, 1) };
  expect(stageOf({ ...filed, Current_Status: "Plan Review" }, "2023-12-25")).toBe("proposed");
  expect(stageOf({ ...filed, Current_Status: "Approved" }, "2023-12-25")).toBe("plans_approved");
  expect(stageOf({ ...filed, Current_Status: "Expired" }, "2023-12-25")).toBeNull();
  expect(stageOf({ File_Date: Date.UTC(2022, 0, 1), Current_Status: "Pending" }, "2023-12-25")).toBeNull();
});

it("leaves out trailers and does not count a bank as a home", () => {
  expect(isBuilding({ Use_Type: "Office", Specific_Use: "Trailer, Portable", B1_WORK_DESC: "New sales office" })).toBe(false);
  expect(homesOf({ Permit_Type: "Commercial Building Permit", Units: "1", B1_WORK_DESC: "Ground up Wells Fargo Bank branch" })).toBeUndefined();
  expect(homesOf({ Permit_Type: "Commercial Building Permit", Units: "0", B1_WORK_DESC: "New multifamily construction consisting of 336 units" })).toBe(336);
});

it("links without the owner", () => {
  expect(projectSourceUrl({ id: row.Permit_No })).not.toMatch(/owner|special_text/i);
});
