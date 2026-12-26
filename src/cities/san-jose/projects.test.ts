import { expect, it } from "vitest";
import { dayOf, kindOf, type Row, readPermit } from "./projects";

const row: Row = {
  gx_location: "973  OPAL DR 2 , SAN JOSE CA 95117", ASSESSORS_PARCEL_NUMBER: "29926029", FOLDERNUMBER: "2024-111170-RS", FOLDERDESC: "1 & 2 Family Detached Dwellings",
  FOLDERNAME: "(BEPM 100%) NEW DETACHED ADU", SUBTYPEDESCRIPTION: "ADU   Accessory Dwelling Unit", WORKDESCRIPTION: "New Construction",
  PERMITAPPROVALS: "B-Complete", ISSUEDATE: "12/1/2026 12:00:00 AM", DWELLINGUNITS: "1",
};

it("reads a permit and finds its property", () => {
  const spots = new Map([["29926029", { lat: 37.31, lon: -121.95 }]]);
  expect(readPermit(row, spots)?.project).toMatchObject({ address: "973 Opal Drive", lotId: "29926029", homes: 1, permittedOn: "2026-12-01", lat: 37.31 });
  expect(readPermit(row, new Map())).toBeNull();
});

it("leaves out homes that are made out of a garage", () => {
  expect(kindOf(row)).toBe("new_building");
  expect(kindOf({ ...row, FOLDERNAME: "CODE CASE (BEPM100%%) DETACHED GARAGE CONVERSION TO ADU" })).toBeNull();
  expect(kindOf({ ...row, SUBTYPEDESCRIPTION: "Closed Public Parking Garage" })).toBeNull();
  expect(kindOf({ ...row, WORKDESCRIPTION: "Additions/Alterations" })).toBeNull();
  expect(kindOf({ ...row, WORKDESCRIPTION: "Demolition", FOLDERNAME: "DEMO SFR" })).toBe("demolition");
});

it("reads dates", () => {
  expect(dayOf("3/20/2025 12:00:00 AM")).toBe("2025-03-20");
  expect(dayOf("")).toBeFalsy();
});
