import { expect, it } from "vitest";
import { homesOf, isBuilding, readPermit } from "./projects";

const row = {
  "Record ID": "RES-NEW-26-00083", "Permit Type": "Residential New Construction Permit", Address: "320 E BRADLEY AV, MILWAUKEE, WI 532073965",
  "Date Opened": "2026-05-12 00:00:00", "Date Issued": "2026-05-15 00:00:00", "Use of Building": "Two-family dwelling",
};

it("reads a permit and looks up where it is", () => {
  const spot = { lat: 42.97, lon: -87.9 };
  expect(readPermit(row, () => spot)?.project).toMatchObject({ address: "320 East Bradley Avenue", homes: 2, permittedOn: "2026-05-15", ...spot });
  expect(readPermit(row, () => undefined)).toBeNull();
});

it("tells buildings from garages", () => {
  expect(["Detached garage", "shed", "Parking Lot", "Outdoor Classroom", "other", ""].filter(isBuilding)).toEqual([]);
  expect(["One-family dwelling", "Hotel", "R-2", "Multi Family", "Self-Storage"].filter(isBuilding)).toHaveLength(5);
  expect(homesOf("Multi Family")).toBeUndefined();
});
