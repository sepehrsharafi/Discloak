import { expect, test } from "vitest";
import { addressOfLine, buildingAddress, splitLine } from "./addresses";

test.each([
  ["215 GAR", "CENTER STREET", "215 Center Street"],
  ["25-57GAR", "98 STREET", "25-57 98th Street"],
  ["115-72AGAR", "120 STREET", "115-72A 120th Street"],
  ["31-42 REAR", "38 STREET", "31-42 38th Street"],
  ["966 REAR B", "GREENE AVENUE", "966 Greene Avenue"],
  ["247REAR-B", "EAST   31 STREET", "247 East 31st Street"],
  ["129-15 REA", "135 AVENUE", "129-15 135th Avenue"],
  ["109- 74", "FARMERS BOULEVARD", "109-74 Farmers Boulevard"],
  ["320F", "BEACH  101 STREET", "320F Beach 101st Street"],
  ["138 A", "BAY 22 STREET", "138A Bay 22nd Street"],
  ["295", "FRONT STREET", "295 Front Street"],
])("%s %s reads %s", (houseNumber, street, shown) => {
  expect(buildingAddress(houseNumber, street)).toBe(shown);
});

test.each([
  ["504 EAST NY AVENUE", "504 East New York Avenue"],
  ["2 B'WAY", "2 Broadway"],
  ["12 E  14 ST", "12 East 14th Street"],
  ["200 PARK AVE S", "200 Park Avenue South"],
  ["1702 AVE S", "1702 Avenue S"],
  ["100 ST NICHOLAS AVE", "100 St Nicholas Avenue"],
  ["45 97 ST TRANSVERSE", "45 97th Street Transverse"],
  ["104-01 GAR 216 STREET", "104-01 216th Street"],
  ["156 REAR MARINE STREET", "156 Marine Street"],
  ["EMPIRE STATE BUILDING", "Empire State Building"],
])("%s reads %s", (line, shown) => {
  expect(addressOfLine(line)).toBe(shown);
});

test("a street without a house number is not split", () => {
  expect(splitLine("12 AVENUE")).toEqual({ street: "12 AVENUE" });
  expect(addressOfLine("12 AVENUE")).toBe("12th Avenue");
  expect(splitLine("338 5 AVENUE")).toEqual({ houseNumber: "338", street: "5 AVENUE" });
});
