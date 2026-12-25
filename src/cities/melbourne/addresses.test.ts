import { describe, expect, it } from "vitest";
import { areaOf, createLocator, propertyOf, readAddress, sharesHouseNumbers, streetLine } from "./addresses";

const read = (line: string) => readAddress(line)!;

describe("readAddress", () => {
  it("handles every way the city writes them", () => {
    expect(read("Royal Standard Hotel, 333-337 William Street, WEST MELBOURNE VIC 3003")).toEqual({
      houseNumber: "333-337",
      street: "William Street",
      suburb: "West Melbourne",
      postcode: "3003",
      prefix: "Royal Standard Hotel",
    });
    expect(streetLine(read("Melbourne University 197-235 Bouverie Street CARLTON VIC 3053"))).toBe("197-235 Bouverie Street");
    expect(read("204-208 Albert Street, East Melbourne 3002").suburb).toBe("East Melbourne");
  });

  it("does not mix up a street and a suburb that both name a direction", () => {
    expect(read("239-293 Wellington Parade South, EAST MELBOURNE VIC 3002").street).toBe("Wellington Parade South");
    expect(read("42 MacArthur Place North, CARLTON VIC 3053").suburb).toBe("Carlton");
    expect(read("65-67 Arden Street NORTH MELBOURNE VIC 3051").street).toBe("Arden Street");
  });

  it("wants a house number inside the city", () => {
    expect(readAddress("Brunton Avenue, East Melbourne, 3002")).toBeNull();
    expect(readAddress("12 Smith Street, FITZROY VIC 3065")).toBeNull();
  });
});

it("areaOf tells the center from St Kilda Road", () => {
  expect(areaOf(read("8 Collins Street MELBOURNE VIC 3000"))).toBe("Melbourne CBD");
  expect(areaOf(read("435-437 St Kilda Road MELBOURNE VIC 3004"))).toBe("St Kilda Road");
  expect(areaOf(read("971 Collins Street DOCKLANDS VIC 3008"))).toBe("Docklands");
});

it("sharesHouseNumbers stays on one side of the street", () => {
  expect(sharesHouseNumbers("11-13", "11")).toBe(true);
  expect(sharesHouseNumbers("2-10", "5")).toBe(false);
  expect(sharesHouseNumbers("66", "66-68")).toBe(true);
  expect(sharesHouseNumbers("12A", "12")).toBe(true);
});

describe("createLocator", () => {
  const property = (line: string, id: string, lat = -37.82) => ({ address: read(line), id, point: { lat, lon: 144.94 }, size: 3_000 });
  const locate = createLocator([
    property("945-967 Collins Street, DOCKLANDS VIC 3008", "whole"),
    property("951 Collins Street, DOCKLANDS VIC 3008", "exact"),
    property("1A Queens Bridge Street, SOUTHBANK VIC 3006", "square"),
    property("20 Park Street, SOUTH YARRA VIC 3141", "south", -37.835),
    property("20 Park Street, PARKVILLE VIC 3052", "north", -37.785),
  ]);

  it("prefers the exact number, then the property around it", () => {
    expect(locate(read("951 Collins Street DOCKLANDS VIC 3008"))?.id).toBe("exact");
    expect(locate(read("953 Collins Street DOCKLANDS VIC 3008"))?.id).toBe("whole");
  });

  it("does not guess between two streets with the same name", () => {
    expect(locate(read("20 Park Street, PARKVILLE VIC 3052"))?.id).toBe("north");
    expect(locate(read("20 Park Street, CARLTON VIC 3053"))).toBeUndefined();
  });

  it("propertyOf rejects a neighbor", () => {
    const address = read("1-7 Queens Bridge Street SOUTHBANK VIC 3006");
    expect(locate(address)?.id).toBe("square");
    expect(propertyOf(address, locate(address))).toBeUndefined();
  });
});
