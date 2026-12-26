import { expect, it } from "vitest";
import { homesOf, kindOf, projectSourceUrl, readPermit } from "./projects";

const row = {
  Permit__: "2026062693", Permit_Type_Description: "Building Commercial - New", Permit_Subtype_Description: "Restaurant (Full Service)",
  Date_Entered: Date.UTC(2026, 6, 29), Date_Issued: Date.UTC(2026, 11, 22), Address: "3827 CLEGHORN AVE", Purpose: "to construct 2125SF restaurant.",
};
const spot = { x: -86.819354, y: 36.107889 };

it("reads permits and applications", () => {
  expect(readPermit(row, spot)?.project).toMatchObject({ address: "3827 Cleghorn Avenue", stage: "approved_to_build", permittedOn: "2026-12-22" });
  expect(readPermit({ ...row, Date_Issued: null, Date_Entered: Date.now() }, spot)?.project.stage).toBe("proposed");
  expect(readPermit({ ...row, Date_Issued: null, Date_Entered: Date.UTC(2015, 0, 1) }, spot)).toBeNull();
  expect(readPermit({ ...row, Address: "4420 A PROVIDENCE HTS" }, spot)?.project.address).toBe("4420A Providence Heights");
});

it("leaves out food trucks, sheds and sales trailers", () => {
  expect(kindOf({ ...row, Permit_Subtype_Description: "Mobile Food Truck" })).toBeNull();
  expect(kindOf({ ...row, Permit_Subtype_Description: "Accessory Structure, Garage" })).toBeNull();
  expect(kindOf({ ...row, Purpose: "to construct 480 SF Detached storage building, open on 2 sides" })).toBeNull();
  expect(kindOf({ ...row, Permit_Type_Description: "Building Demolition Permit", Permit_Subtype_Description: "Demo Permit - Residential Accessory" })).toBeNull();
});

it("knows how many homes a house has", () => {
  expect(homesOf({ Permit_Subtype_Description: "Single Family Residence", Purpose: "" })).toBe(1);
  expect(homesOf({ Permit_Subtype_Description: "Duplex", Purpose: "" })).toBe(2);
  expect(homesOf({ Permit_Subtype_Description: "Multifamily, Apt / Twnhome > 5 Unit Bldg", Purpose: "to construct 120 unit apartment building" })).toBe(120);
});

it("links to the table a permit is in, without the applicant", () => {
  expect(projectSourceUrl({ id: "1", stage: "proposed" })).toContain("Applications");
  expect(projectSourceUrl({ id: "1", stage: "approved_to_build" })).toContain("Issued");
  expect(projectSourceUrl({ id: "1", stage: "proposed" })).not.toMatch(/Contact|Purpose/);
});
