import { describe, expect, it } from "vitest";
import { properAddress, properCase, readTypedAddress, streetTypeCode } from "./addresses";
import { floorsIn, homesIn } from "../shared/descriptions";

describe("properAddress", () => {
  it("writes street types in full and keeps quadrants", () => {
    expect(properAddress("1212 17 AV SW")).toBe("1212 17 Avenue SW");
    expect(properAddress("20 SAGE HILL BV NW")).toBe("20 Sage Hill Boulevard NW");
    expect(properAddress("112 10A ST NW")).toBe("112 10A Street NW");
  });

  it("leaves names alone that look like a street type", () => {
    expect(properAddress("1404 ST ANDREWS PL NW")).toBe("1404 St Andrews Place NW");
  });

  it("knows names that plain title case gets wrong", () => {
    expect(properCase("MCKENZIE TOWNE")).toBe("McKenzie Towne");
    expect(properCase("NA'A DRIVE SW")).toBe("Na'a Drive SW");
  });
});

describe("readTypedAddress", () => {
  const calgary = (query: string) => readTypedAddress(query, streetTypeCode);

  it("spells the street type the way the city does", () => {
    expect(calgary("1212 17th Ave SW")).toEqual({ houseNumber: "1212", streets: ["17 AVE SW", "17 AV SW"] });
    expect(calgary("1212 17 aven")).toEqual({ houseNumber: "1212", streets: ["17 AVEN", "17 AV"] });
    expect(readTypedAddress("10125 - 108 st", (name) => name).streets).toEqual(["108 ST", "108 STREET"]);
  });

  it("does not take a numbered street for a house number", () => {
    expect(calgary("17 Avenue SW")).toEqual({ houseNumber: undefined, streets: ["17 AVENUE SW", "17 AV SW"] });
  });

  it("drops characters with a meaning in the query language", () => {
    expect(calgary("12 %_ main").streets).toEqual(["MAIN"]);
  });
});

describe("floorsIn", () => {
  it("reads numbers and words", () => {
    expect(floorsIn("To construct a 6-storey apartment building")).toBe(6);
    expect(floorsIn("A new, two storey, 4 unit rowhouse")).toBe(2);
    expect(floorsIn("6 Unit 3 Story Rowhouse")).toBe(3);
  });

  it("takes the tallest tower, not the podium or the parking", () => {
    expect(floorsIn("two towers (34-storey East Tower and 31-storey West Tower) with 6-storey podium")).toBe(34);
    expect(floorsIn("a 29 storey tower over 32 storeys of below grade parking")).toBe(29);
  });

  it("leaves half storeys out", () => {
    expect(floorsIn("a 2 ½ storey house")).toBeUndefined();
    expect(floorsIn("a 2.5 storey house")).toBeUndefined();
  });
});

describe("homesIn", () => {
  it("reads one clear number", () => {
    expect(homesIn("34-storey building containing 679 below market rental dwellings, 6 (six) CRUs")).toBe(679);
    expect(homesIn("a 4-unit Multiple Dwelling")).toBe(4);
  });

  it("does not count shops or guest suites", () => {
    expect(homesIn("2 retail units and 361 residential units and one (1) guest suite")).toBe(361);
  });

  it("accepts a total only with its parts", () => {
    expect(homesIn("1st storey - 1 dwelling unit, 2nd to 6th storeys - dwelling units. Total dwelling units = 40.")).toBe(40);
    expect(homesIn("21 dwelling units (17 strata market dwelling units and 4 rental units)")).toBe(21);
    expect(homesIn("a total of 469 Dwelling Units and a tower containing 286 Dwelling Units")).toBeUndefined();
  });
});
