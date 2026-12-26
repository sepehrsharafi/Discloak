import { expect, it } from "vitest";
import { kindOf, projectSourceUrl, spotIn, stageOf, readPermit } from "./projects";

const row = {
  "PERMIT TYPE": "Res New Building Permit", "PERMIT #": "RES-RBP-PMT26-36603465", "PROJECT NAME": "Building No: ; Unit No: n/a", "WORK TYPE": "New",
  ADDRESS: "107 FIELD CREST, City of San Antonio, TX 78209", X_COORD: "-98.454205", Y_COORD: "29.487011", "DATE SUBMITTED": "2026-11-17", "DATE ISSUED": "2026-12-11",
};

it("reads a permit", () => {
  expect(readPermit(row, () => undefined)?.project).toMatchObject({ address: "107 Field Crest", lat: 29.487011, filedOn: "2026-11-17", permittedOn: "2026-12-11" });
});

it("looks up the spot when it is given in feet", () => {
  const inFeet = { X_COORD: "2076498.5", Y_COORD: "13708187.9" };
  expect(spotIn(inFeet)).toBeUndefined();
  expect(readPermit({ ...row, ...inFeet }, () => ({ lat: 29.4, lon: -98.6 }))?.project.lat).toBe(29.4);
});

it("tells applications for buildings from those for fences and refits", () => {
  const larger = { "PERMIT TYPE": "Commercial Project Application" };
  expect(kindOf({ ...larger, "PROJECT NAME": "Minor Structures - Commercial Fence" })).toBeNull();
  expect(kindOf({ ...larger, "PROJECT NAME": "EXPRESS - Minor Plans - Suite 150 MD Hyperbaric-Renovations" })).toBeNull();
  expect(kindOf({ "PERMIT TYPE": "Comm New Building Permit", "PROJECT NAME": "AFF - 4253 JAGUAR PKWY - B9 POOL TRELLIS" })).toBeNull();
  expect(kindOf({ "PERMIT TYPE": "Res Building Application", "PROJECT NAME": "3715 Howard st - New Residential Home" })).toBe("new_building");
});

it("forgets applications after a year", () => {
  expect(stageOf({ "PERMIT TYPE": "Res Building Application", "DATE SUBMITTED": "2026-06-01" }, "2025-12-25")).toBe("proposed");
  expect(stageOf({ "PERMIT TYPE": "Res Building Application", "DATE SUBMITTED": "2025-06-01" }, "2025-12-25")).toBeNull();
});

it("links to the table a permit is in, without names", () => {
  expect(projectSourceUrl({ id: "A", permittedOn: "2024-05-01" })).toContain("c22b1ef2");
  expect(projectSourceUrl({ id: "A", permittedOn: "2026-05-01" })).toContain("c21106f9");
  expect(projectSourceUrl({ id: "A" })).toContain("fbb7202e");
  expect(decodeURIComponent(projectSourceUrl({ id: "A" }))).not.toMatch(/CONTACT|PROJECT/);
});
