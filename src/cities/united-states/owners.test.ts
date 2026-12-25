import { expect, it } from "vitest";
import { linkedByName, ownerFrom } from "./owners";

const kindOf = (name: string) => ownerFrom(name, "1", "https://example.org")?.kind;

it("never names people, their trusts, or anyone in doubt", () => {
  for (const name of ["JANE DOE", "DOE JANE & JOHN", "JOHN DOE REVOCABLE TRUST", "DOE FAMILY TRUST", "STATE OF MIND", "COOK JOHN", "DOE JANE TRS", "SMITH, GRETCHEN", "JANE A DOE TRUSTEE"]) {
    expect(ownerFrom(name, "1", "https://example.org")).toEqual({ kind: "private", lotId: "1" });
  }
});

it("names companies and governments", () => {
  expect(ownerFrom("FOREST ARCH LLC", "1", "https://example.org")).toMatchObject({ kind: "company", name: "Forest Arch LLC" });
  for (const name of ["CITY OF BOSTON", "MIAMI-DADE COUNTY", "CITY OF CHICAGO", "CHICAGO PARK DISTRICT", "UNITED STATES OF AMERICA", "DISTRICT OF COLUMBIA (LAND ONLY)", "SEPTA"]) {
    expect(kindOf(name)).toBe("public_body");
  }
});

it("writes out names the records cut short", () => {
  expect(ownerFrom("CHICAGO CITY OF", "1", "https://example.org")).toMatchObject({ kind: "public_body", name: "City of Chicago" });
});

it("knows when there is no single owner", () => {
  expect(ownerFrom("REFERENCE ONLY", "1", "https://example.org")).toBeNull();
  expect(ownerFrom("", "1", "https://example.org")).toBeNull();
});

it("links other buildings of a company, and never looks for those of a person", async () => {
  const lots = async () => [
    { lotId: "1", line: "1 MAIN ST", district: "Boston", lat: 42, lon: -71 },
    { lotId: "2", line: "2 MAIN ST", district: "Boston", lat: 42, lon: -71 },
    { lotId: "3", line: "MAIN ST", district: "Boston", lat: 42, lon: -71 },
    { lotId: "4", line: "4 MAIN ST", district: "Boston", lat: NaN, lon: NaN },
  ];
  expect((await linkedByName("FOREST ARCH LLC", "1", "", lots))?.buildings).toEqual([
    { lotId: "2", address: "2 Main Street", district: "Boston", lat: 42, lon: -71 },
  ]);
  expect(await linkedByName("JANE DOE", "1", "", () => Promise.reject(new Error("asked")))).toBeNull();
});
