import { describe, expect, it } from "vitest";
import { namesSite, readWanted, roughNames } from "./named-addresses";

const names = (text: string, address: string, anyDirection = false) => namesSite(text, readWanted(address)!, anyDirection);

describe("namesSite", () => {
  it("does not mind the spelling", () => {
    expect(names("10201 W. Pico Blvd., Los Angeles, CA 90064", "10201 West Pico Boulevard")).toBe(true);
    expect(names("ZONING APPROVAL AT 4920 N SHERIDAN ROAD", "4920 North Sheridan Road")).toBe(true);
    expect(names("LAKEFRONT APPROVAL FOR 6150 N. SHERIDAN", "6150 North Sheridan Road")).toBe(true);
    expect(names("202 W Sixth St", "202 West 6th Street")).toBe(true);
    expect(names("2321Flower St, Los Angeles", "2321 South Flower Street", true)).toBe(true);
  });

  it("finds a number in a list or a row, on the right side of the street", () => {
    expect(names("10201 and 10267-10275 West Pico Blvd., Los Angeles, CA", "10271 West Pico Boulevard")).toBe(true);
    expect(names("10201 and 10267-10275 West Pico Blvd., Los Angeles, CA", "10270 West Pico Boulevard")).toBe(false);
    expect(names("10025-29 S Broadway", "10029 South Broadway")).toBe(true);
    expect(names("400, 402 & 408 CONGRESS AVENUE", "402 Congress Avenue")).toBe(true);
    expect(names("1300, 1306 AND 1308 W LYNN ST., 1611 AND 1613 W 14TH ST", "1613 West 14th Street")).toBe(true);
  });

  it("does not take part of a number, another street or another direction", () => {
    expect(names("1376 S Grand Ave", "376 South Grand Avenue")).toBe(false);
    expect(names("1200 S Grand View St", "1200 South Grand Avenue")).toBe(false);
    expect(names("1200 S Grand Pl", "1200 South Grand Avenue")).toBe(false);
    expect(names("500 S. CONGRESS AVE", "500 Congress Avenue")).toBe(false);
    expect(names("500 CONGRESS AVE", "500 South Congress Avenue")).toBe(false);
    expect(names("5700 Wilshire", "5700 West Wilshire Boulevard", true)).toBe(true);
    expect(names("5700 E Wilshire", "5700 West Wilshire Boulevard", true)).toBe(false);
  });

  it("does not take a postcode or a crossing for an address", () => {
    expect(names("Los Angeles, CA 90012", "90012 Main Street")).toBe(false);
    expect(names("3RD STREET AND CONGRESS AVENUE", "3 Congress Avenue")).toBe(false);
  });
});

it("roughNames knows both ways to write a numbered street", () => {
  expect(roughNames(readWanted("202 West 6th Street")!)).toEqual(["6TH", "SIXTH"]);
  expect(roughNames(readWanted("1200 South Grand Avenue")!)).toEqual(["GRAND"]);
});
