import { describe, expect, it } from "vitest";
import { isForBuilding, isHouse, kindOf } from "./kinds";

const NEW = "Erection of a new structure";
const ALTERED = "Alterations or additions to an existing building or structure";
const NEW_USE = "Change of use of land or a building or the classification of a building under the Building Code of Australia";

const kind = (types: string[], cost = 1_000_000, homes?: number) => kindOf({ types, cost, homes });

describe("kindOf", () => {
  it("recognizes new buildings in both of the state's vocabularies", () => {
    expect(kind(["Demolition", NEW, "Shop top housing", "Retail Premise"])).toBe("new_building");
    expect(kind(["Residential flat building"])).toBe("new_building");
    expect(kind(["Dwelling house", NEW], 600_000, 1)).toBe("new_building");
  });

  it("only counts shops and offices when a structure goes up", () => {
    expect(kind(["Office Premise", NEW])).toBe("new_building");
    expect(kind(["Office Premise"])).toBeNull();
    expect(kind(["Demolition", "Office premises", "Restaurant or cafe"], 225_000_000)).toBe("new_building");
  });

  it("leaves out work around a house, small extensions and fit-outs", () => {
    expect(kind(["Dwelling house", NEW, "Swimming pool"], 600_000, 0)).toBeNull();
    expect(kind(["Swimming pool", NEW])).toBeNull();
    expect(kind(["Dwelling house", ALTERED], 900_000)).toBeNull();
    expect(kind(["Office Premise", ALTERED, NEW_USE], 40_000_000)).toBeNull();
    expect(kind(["Dwelling house"], 40_000)).toBeNull();
  });

  it("keeps large conversions and extensions", () => {
    expect(kind(["Hotel or motel accommodation", NEW_USE], 6_000_000)).toBe("conversion");
    expect(kind(["Commercial development", ALTERED, NEW], 86_000_000)).toBe("conversion");
    expect(kind(["Shop top housing", ALTERED], 3_000_000, 6)).toBe("conversion");
  });

  it("does not take homes that are already there for new ones", () => {
    expect(kind(["Residential flat building", ALTERED], 600_000, 10)).toBeNull();
  });

  it("does not mistake a new use of land for a conversion", () => {
    expect(kind(["Demolition", "Seniors housing", NEW, NEW_USE], 153_000_000, 217)).toBe("new_building");
  });

  it("tells a demolition from a cleared site for new homes", () => {
    expect(kind(["Demolition"], 24_000, 0)).toBe("demolition");
    expect(kind(["Demolition", "Subdivision"], 900_000, 2)).toBe("new_building");
  });
});

describe("isHouse", () => {
  it("is about one or two homes and nothing else", () => {
    expect(isHouse({ types: ["Dual occupancy", NEW], homes: 2, cost: 0 })).toBe(true);
    expect(isHouse({ types: ["Residential flat building"], homes: undefined, cost: 0 })).toBe(false);
    expect(isHouse({ types: ["Attached dwelling"], homes: 12, cost: 0 })).toBe(false);
  });
});

describe("isForBuilding", () => {
  it("ignores certificates for a shop in a building or the ground below it", () => {
    expect(isForBuilding({ types: ["Residential flat building"] })).toBe(true);
    expect(isForBuilding({ types: ["Retail Premise", ALTERED] })).toBe(false);
    expect(isForBuilding({ types: ["Earthworks / change in levels"] })).toBe(false);
  });
});
