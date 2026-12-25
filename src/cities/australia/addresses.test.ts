import { describe, expect, it } from "vitest";
import { formatAddress, properCase, readTypedAddress, splitAddress } from "./addresses";

describe("formatAddress", () => {
  it("writes addresses the way people do", () => {
    expect(formatAddress("189-197", "KENT STREET")).toBe("189-197 Kent Street");
    expect(formatAddress("12a", "THE CRESCENT")).toBe("12A The Crescent");
    expect(formatAddress("7", "O'DEA AVENUE")).toBe("7 O'Dea Avenue");
  });

  it("keeps the second capital in Scottish names", () => {
    expect(properCase("MCCLYMONTS ROAD")).toBe("McClymonts Road");
  });
});

describe("readTypedAddress", () => {
  it("needs a house number and the start of a street", () => {
    expect(readTypedAddress("george street")).toBeNull();
    expect(readTypedAddress("100")).toBeNull();
    expect(readTypedAddress("48 oxf")).toEqual({ houseNumber: "48", street: "OXF" });
  });

  it("spells out street types, except the one still being typed", () => {
    expect(readTypedAddress("12 glebe point rd")?.street).toBe("GLEBE POINT ROAD");
    expect(readTypedAddress("25 crown st, surry")?.street).toBe("CROWN STREET SURRY");
    expect(readTypedAddress("100 george st")?.street).toBe("GEORGE ST");
  });

  it("tells Saint from Street", () => {
    expect(readTypedAddress("1 st johns rd")?.street).toBe("ST JOHNS ROAD");
    expect(readTypedAddress("5 old st kilda rd")?.street).toBe("OLD ST KILDA ROAD");
  });

  it("looks up the building of a flat, and ignores state and postcode", () => {
    expect(readTypedAddress("5/12 Smith Street")).toEqual({ houseNumber: "12", street: "SMITH STREET" });
    expect(readTypedAddress("300 Elizabeth Street, Surry Hills NSW 2010")?.street).toBe("ELIZABETH STREET SURRY HILLS");
  });
});

describe("splitAddress", () => {
  it("takes a full address apart", () => {
    expect(splitAddress("1 Tablelands St, Box Hill NSW 2765")).toEqual({
      houseNumber: "1", street: "TABLELANDS STREET", suburb: "BOX HILL",
    });
    expect(splitAddress("165 - 171 Milton Street Ashbury")?.houseNumber).toBe("165-171");
  });

  it("only gives a direction to the street before a comma", () => {
    expect(splitAddress("141 Rooty Hill Road South, Eastern Creek NSW 2766")?.suburb).toBe("EASTERN CREEK");
    expect(splitAddress("22 Cornforth Crescent North Kellyville")?.suburb).toBe("NORTH KELLYVILLE");
  });

  it("gives up on lots and lists of addresses", () => {
    expect(splitAddress("Lot 109 Amherst Walk Gledswood Hills NSW 2557")).toBeNull();
    expect(splitAddress("174/1284562")).toBeNull();
    expect(splitAddress("28-42 Bronte Rd & 84 Ebley St Bondi Junction NSW")).toBeNull();
  });
});
