import { describe, expect, it } from "vitest";
import { baseAddress, vancouverAddress } from "./addresses";
import { homesFrontAndRear, homesInHouse, kindOf, listedHomes } from "./projects";

const permit = (typeofwork: string, scope: string, projectvalue = 0, permitcategory: string | null = null) => ({
  typeofwork,
  projectdescription: `High Density Housing / Commercial - ${typeofwork} - ${scope}`,
  projectvalue,
  permitcategory,
});

describe("kindOf", () => {
  it("keeps whole buildings", () => {
    expect(kindOf(permit("New Building", "To construct a 5-storey residential building"))).toBe("new_building");
    expect(kindOf(permit("Demolition / Deconstruction", "To demolish this existing house"))).toBe("demolition");
  });

  it("drops withdrawn permits, but not for a later note about an engineer", () => {
    expect(kindOf(permit("New Building", "WITHDRAWN To construct a laneway house"))).toBeNull();
    const longNote = `To construct a 6-storey building. ${"x ".repeat(80)} John is withdrawing as engineer`;
    expect(kindOf(permit("New Building", longNote))).toBe("new_building");
  });

  it("finds new buildings filed as an alteration", () => {
    expect(kindOf(permit("Addition / Alteration", "To construction a new 6-storey mixed use building", 18_800_000))).toBe("new_building");
  });

  it("keeps conversions to homes and drops fit-outs", () => {
    expect(
      kindOf(permit("Addition / Alteration", "To convert this existing dwelling to a Multiple Conversion Dwelling", 1_500_000)),
    ).toBe("conversion");
    expect(kindOf(permit("Addition / Alteration", "#300 Tenant improvement and change of use in this building", 22_000_000))).toBeNull();
    expect(kindOf(permit("Addition / Alteration", "Addition to this house", 200_000))).toBeNull();
  });
});

describe("homes", () => {
  const house = (uses: string[], projectdescription = "") =>
    homesInHouse({ specificusecategory: uses, projectdescription, typeofwork: "New Building" });

  it("follow from the kind of house", () => {
    expect(house(["Laneway House"])).toBe(1);
    expect(house(["Single Detached House w/Sec Suite"])).toBe(2);
    expect(house(["Duplex w/Secondary Suite"], "a two-family dwelling with two secondary suites")).toBe(4);
    expect(house(["Duplex", "Lock -off Unit"])).toBeUndefined();
  });

  it("add up a front and a rear building", () => {
    expect(homesFrontAndRear("a three-storey two-unit front building and a two-storey one-unit rear building")).toBe(3);
    expect(homesFrontAndRear("a three-storey two-unit front building with parking")).toBeUndefined();
  });

  it("are listed by address on many permits", () => {
    const list = "Address Information: #1-1718 Island Av - One Dwelling Unit (north) #2-1718 Island Av - One Dwelling Unit (south)";
    expect(listedHomes(list)).toEqual(["#1-1718ISLANDAV", "#2-1718ISLANDAV"]);
    expect(listedHomes("One Dwelling Unit")).toEqual([]);
  });
});

describe("addresses", () => {
  it("are written the way locals do", () => {
    expect(vancouverAddress("3536 W 22ND AVENUE, Vancouver, BC V6S 1J3")).toBe("3536 West 22nd Avenue");
    expect(vancouverAddress("3646 NORMANDY DRIVE #3, Vancouver, BC")).toBe("3646 Normandy Drive");
    expect(vancouverAddress("2935 SE MARINE DRIVE")).toBe("2935 SE Marine Drive");
  });

  it("match across spellings", () => {
    expect(baseAddress("453 W 12TH AV")).toBe(baseAddress("453 W 12TH AVENUE, Vancouver, BC"));
  });
});
