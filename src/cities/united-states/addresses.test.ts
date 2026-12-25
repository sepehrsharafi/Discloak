import { describe, expect, it } from "vitest";
import { addressFromLine, fitsTyped, properAddress, readTypedAddress, withoutCity } from "./addresses";

describe("properAddress", () => {
  it("spells out directions and types", () => {
    expect(properAddress("8114", "S SAN PEDRO ST")).toBe("8114 South San Pedro Street");
    expect(properAddress(4830, "NW 15 AV")).toBe("4830 NW 15th Avenue");
    expect(properAddress("50", "01ST ST")).toBe("50 1st Street");
    expect(properAddress("713", "NW 7 STRD")).toBe("713 NW 7th Street Road");
  });

  it("keeps names that look like a direction or a type", () => {
    expect(properAddress("1200", "E ST")).toBe("1200 E Street");
    expect(properAddress("10", "S ST ANDREWS PL")).toBe("10 South St Andrews Place");
    expect(properAddress("4319", "E ST SE")).toBe("4319 E Street SE");
    expect(properAddress("1516", "EAST CAPITOL ST NE")).toBe("1516 East Capitol Street NE");
    expect(properAddress("449", "Avenue H")).toBe("449 Avenue H");
    expect(properAddress("640", "E Broadway")).toBe("640 East Broadway");
  });

  it("knows Scottish names and letters behind a number", () => {
    expect(properAddress("867", "MCALLISTER ST")).toBe("867 McAllister Street");
    expect(properAddress("104R-106r", "Walter ST")).toBe("104R-106R Walter Street");
  });
});

it("addressFromLine needs a real house number", () => {
  expect(addressFromLine("103-111 Arch St")).toBe("103-111 Arch Street");
  expect(addressFromLine("0 UNKNOWN")).toBeNull();
  expect(addressFromLine("Pier 70")).toBeNull();
});

it("withoutCity drops the city, not a street named after one", () => {
  expect(withoutCity("100 Main St Boston MA 02135")).toBe("100 Main St");
  expect(withoutCity("1200 S Figueroa St, Los Angeles, CA")).toBe("1200 S Figueroa St");
  expect(withoutCity("1600 Pennsylvania Ave NW, Washington, DC 20500")).toBe("1600 Pennsylvania Ave NW");
  expect(withoutCity("1200 Chicago")).toBe("1200 Chicago");
  expect(withoutCity("500 N Washington")).toBe("500 N Washington");
  expect(withoutCity("1200 W Chicago Ave")).toBe("1200 W Chicago Ave");
});

describe("readTypedAddress", () => {
  it("finds the name between direction and type", () => {
    expect(readTypedAddress("1200 S. Grand Ave")).toEqual({ houseNumber: 1200, names: ["GRAND"] });
    expect(readTypedAddress("1200 grand aven")).toEqual({ houseNumber: 1200, names: ["GRAND"] });
    expect(readTypedAddress("1200 E St")).toEqual({ houseNumber: 1200, names: ["E"] });
  });

  it("spells numbered streets every way the lists do", () => {
    expect(readTypedAddress("3850 5th ave")?.names).toEqual(["5TH", "05TH", "FIFTH"]);
    expect(readTypedAddress("3850 fifth")?.names).toEqual(["5TH", "05TH", "FIFTH"]);
    expect(readTypedAddress("100 11th st")?.names).toEqual(["11TH"]);
    expect(readTypedAddress("4830 nw 15")?.names).toEqual(["15"]);
  });

  it("waits for a number and a street", () => {
    expect(readTypedAddress("1200")).toBeNull();
    expect(readTypedAddress("Grand Avenue")).toBeNull();
  });
});

it("fitsTyped tells streets with similar names apart", () => {
  expect(fitsTyped("1200 grand ave", "1200 South Grand Avenue")).toBe(true);
  expect(fitsTyped("1200 grand ave", "1200 South Grand View Street")).toBe(false);
  expect(fitsTyped("1200 grand vi", "1200 South Grand View Street")).toBe(true);
  expect(fitsTyped("50 first st", "50 1st Street")).toBe(true);
  expect(fitsTyped("103 arch", "103-111 Arch Street")).toBe(true);
});
