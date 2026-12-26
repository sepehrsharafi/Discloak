import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, stageOf, readPermit } from "./projects";

const row = {
  permitnum: "2026P05132", permittypemapped: "Building", workclass: "RNEW", statuscurrent: "ISSUED", originaladdress1: "3138 HACKBERRY ST", units: "1",
  proposeduse: '"1-2-3 FM"', applieddate: "2026-06-05T00:00:00.000", issueddate: "2026-08-24T00:00:00.000", neighborhood: "EVANSTON", latitude: "39.135381", longitude: "-84.473943",
};

it("reads a permit", () => {
  expect(readPermit(row)?.project).toMatchObject({ address: "3138 Hackberry Street", homes: 1, filedOn: "2026-06-05", permittedOn: "2026-08-24" });
  expect(readPermit({ ...row, neighborhood: "N/A" })?.project.area).toBeUndefined();
  expect(readPermit({ ...row, latitude: undefined })).toBeNull();
});

it("follows the status", () => {
  expect(stageOf({ statuscurrent: "ROUTE", applieddate: "2026-06-15" }, "2023-12-25")).toBe("proposed");
  expect(stageOf({ statuscurrent: "APPROVED", applieddate: "2026-06-15" }, "2023-12-25")).toBe("plans_approved");
  expect(stageOf({ statuscurrent: "APPLIED", applieddate: "2022-06-15" }, "2023-12-25")).toBeNull();
  expect(stageOf({ statuscurrent: "CLOSED" })).toBe("finished");
  expect(stageOf({ statuscurrent: "WITHDRWN" })).toBeNull();
});

it("leaves out sheds and links without the applicant", () => {
  expect(kindOf({ permittypemapped: "Building", proposeduse: '"U"' })).toBeNull();
  expect(kindOf({ permittypemapped: "Wrecking" })).toBe("demolition");
  expect(projectSourceUrl({ id: row.permitnum })).not.toContain("companyname");
});
