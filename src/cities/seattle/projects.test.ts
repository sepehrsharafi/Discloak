import { expect, it } from "vitest";
import { isNewBuilding, kindOfPermit, projectSourceUrl, stageOfLandUse, stageOfPermit, readPermit } from "./projects";

it("follows the permit", () => {
  const tooOld = "2023-12-25";
  expect(stageOfPermit({ statuscurrent: "Issued", issueddate: "2026-01-01" }, tooOld)).toBe("approved_to_build");
  expect(stageOfPermit({ statuscurrent: "Completed", completeddate: "2026-01-01" }, tooOld)).toBe("finished");
  expect(stageOfPermit({ statuscurrent: "Ready for Issuance", applieddate: "2026-01-01" }, tooOld)).toBe("plans_approved");
  expect(stageOfPermit({ statuscurrent: "Corrections Required", applieddate: "2026-01-01" }, tooOld)).toBe("proposed");
  expect(stageOfPermit({ statuscurrent: "Corrections Required", applieddate: "2021-01-01" }, tooOld)).toBeNull();
  expect(stageOfPermit({ statuscurrent: "Expired" }, tooOld)).toBeNull();
});

it("takes a land use decision for approved plans until it runs out", () => {
  const issued = { statuscurrent: "Issued", applieddate: "2022-01-01" };
  expect(stageOfLandUse({ ...issued, expiresdate: "2028-01-01" }, "2026-12-25", "2023-12-25")).toBe("plans_approved");
  expect(stageOfLandUse({ ...issued, expiresdate: "2025-01-01" }, "2026-12-25", "2023-12-25")).toBeNull();
  expect(stageOfLandUse({ statuscurrent: "Reviews In Process", applieddate: "2026-01-01" }, "2026-12-25", "2023-12-25")).toBe("proposed");
});

it("tells a new building from a new border or an antenna", () => {
  expect(isNewBuilding("Land Use Application to allow an 8-story, 29-unit apartment building. Existing structure to be demolished.")).toBe(true);
  expect(isNewBuilding("Land Use Application to subdivide one development site into three unit lots. The construction of residential units is under Project #6988671-CN.")).toBe(false);
  expect(isNewBuilding("Land Use Application to allow a new minor communication utility on the rooftop of an existing institutional building")).toBe(false);
});

it("leaves out decks and garages", () => {
  const permit = { permittypemapped: "Building", permittypedesc: "New" };
  expect(kindOfPermit({ ...permit, housingunitsadded: "2.0", description: "Construct two family dwelling" })).toBe("new_building");
  expect(kindOfPermit({ ...permit, description: "Replace and repair existing deck" })).toBeNull();
  expect(kindOfPermit({ ...permit, description: "Construct garage for future office building" })).toBeNull();
  expect(kindOfPermit({ permittypemapped: "Demolition", description: "Demolish one-family dwelling and garage" })).toBe("demolition");
});

it("reads a permit", () => {
  const row = {
    permitnum: "7083829-CN", statuscurrent: "Issued", permittypemapped: "Building", permittypedesc: "New", housingunitsadded: "1.0",
    originaladdress1: "3843 B CARR PL N", applieddate: "2025-06-01", issueddate: "2026-01-01", latitude: "47.65", longitude: "-122.34",
  };
  expect(readPermit(row, false)?.project).toMatchObject({ address: "3843B Carr Place North", homes: 1, permittedOn: "2026-01-01" });
  expect(readPermit({ ...row, originaladdress1: "2213 E YESLER WAY" }, false)?.project.address).toBe("2213 East Yesler Way");
});

it("links to the table a record is in", () => {
  expect(projectSourceUrl({ id: "3041273-LU" })).toContain("/d/ht3q-kdvx/");
  expect(projectSourceUrl({ id: "7083829-CN" })).toContain("/d/76t5-zqzr/");
});
