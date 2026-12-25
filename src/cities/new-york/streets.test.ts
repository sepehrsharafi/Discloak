import { expect, test } from "vitest";
import { findAddresses, normalizeOfficeStreet, normalizeStreet } from "./streets";

test.each([
  ["WEST 31ST STREET", "W. 31ST ST"],
  ["WEST 31ST STREET", "west 31 Street"],
  ["Fifth Avenue", "5th Ave."],
  ["Saint Felix Street", "ST FELIX ST"],
  ["Prince's Place", "PRINCES PL"],
])("%s and %s are one street", (a, b) => {
  expect(normalizeStreet(a)).toBe(normalizeStreet(b));
});

test("different streets stay different", () => {
  expect(normalizeStreet("East 31st Street")).not.toBe(normalizeStreet("West 31st Street"));
  expect(normalizeStreet("31st Avenue")).not.toBe(normalizeStreet("31st Street"));
});

test("an office street loses its suite and a repeated house number", () => {
  const office = normalizeStreet("West 31st Street");
  expect(normalizeOfficeStreet("254 West 31st street", "254")).toBe(office);
  expect(normalizeOfficeStreet("WEST 31ST ST, 4TH FLOOR", "254")).toBe(office);
  expect(normalizeOfficeStreet("W 31ST STREET SUITE 500", "254")).toBe(office);
});

test("addresses are found inside a sentence", () => {
  expect(findAddresses("Permits for 80 Flatbush Avenue, Brooklyn and 168 Plymouth Street, Brooklyn")).toEqual([
    "80 Flatbush Avenue",
    "168 Plymouth Street",
  ]);
  expect(findAddresses("Various land use matters for Block 1080")).toEqual([]);
});
