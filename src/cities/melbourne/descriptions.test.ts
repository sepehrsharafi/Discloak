import { describe, expect, it } from "vitest";
import { breaksGround, floorsIn, homesIn, kindOfWorks } from "./descriptions";

describe("kindOfWorks", () => {
  const kindOf = (...descriptions: string[]) => kindOfWorks(descriptions);

  it("finds new buildings", () => {
    expect(kindOf("Construction of dwelling")).toBe("new_building");
    expect(kindOf("Proposed Small Second Dwelling")).toBe("new_building");
    expect(kindOf("Construction of a three (3) storey attached dwelling")).toBe("new_building");
    expect(kindOf("20 storey residential tower, including basement level - stage 1")).toBe("new_building");
    expect(kindOf("Stage 3: Raft & Slab on Ground", "Construction of a new building")).toBe("new_building");
    expect(kindOf("Demolition of Dwelling and Construction of Dual Occupancy - Stage 1")).toBe("new_building");
  });

  it("is not fooled by works on an existing building", () => {
    expect(kindOf("Construction of a canopy to an existing building")).toBeNull();
    expect(kindOf("Proposed Re-Roofing of Dwelling")).toBeNull();
    expect(kindOf("Proposed Construction of Pergola to The Rear of The Dwelling")).toBeNull();
    expect(kindOf("Royal Melbourne Showgrounds - New Fire Door Building 3")).toBeNull();
    expect(kindOf("Level 5 - New office fit-out within existing building")).toBeNull();
    expect(kindOf("Construction of a new substation building")).toBeNull();
  });

  it("only counts the demolition of whole buildings", () => {
    expect(kindOf("Demolition of existing building excluding basement walls and slab")).toBe("demolition");
    expect(kindOf("Demolish 18 Storey Office Building to Ground Level")).toBe("demolition");
    expect(kindOf("Stage 2 - Demolition", "20 Elgin street - Demolition of an existing residential building")).toBe("demolition");
    expect(kindOf("Internal Demolition Works to Existing Building")).toBeNull();
    expect(kindOf("Demolition of existing building excluding facade")).toBeNull();
    expect(kindOf("Lot 1 - Demolition of a signalling hut")).toBeNull();
  });

  it("sees the tower that follows a demolition", () => {
    expect(kindOf("Demolition of existing multi story car park building - Stage 1", "Stage 5 - Structure, suspended slabs")).toBe(
      "new_building",
    );
  });

  it("keeps conversions of a whole building and leaves out houses and tenants", () => {
    expect(kindOf("Proposed Change of Use from Student Accommodation to Residential Apartments")).toBe("conversion");
    expect(kindOf("Levels 18 & 30 - Change of use and tenancy fitout")).toBeNull();
    expect(kindOf("Partial demolition, extension & alteration to existing dwelling")).toBeNull();
  });
});

it("breaksGround means piles, but not under an existing building", () => {
  expect(breaksGround(["Stage 1 - Piling, Capping Beam and Bulk Excavation", "Stage 5 - Architectural fitout"])).toBe(true);
  expect(breaksGround(["Alteration and extension - Stage 1: piling"])).toBe(false);
});

describe("sizes", () => {
  it("reads floors as digits or words", () => {
    expect(floorsIn("Construction of Twenty-Two Storey Student Accommodation Building")).toBe(22);
    expect(floorsIn("Construction of a Double Storey Dwelling")).toBe(2);
    expect(floorsIn("Construction of a part 5 and part 6 storey apartment building")).toBe(6);
  });

  it("does not read the floors of what is torn down", () => {
    expect(floorsIn("Demolition of 4-storey building to ground level")).toBeUndefined();
    expect(floorsIn("Demolition of a two storey dwelling and construction of three storey apartment building")).toBe(3);
  });

  it("reads homes only when there is one number", () => {
    expect(homesIn("Proposed Construction of Eleven (11) Townhouses and Common Carpark with Car Stackers")).toBe(11);
    expect(homesIn("Construction of three (3) storey apartment building comprising nine (9) apartments")).toBe(9);
    expect(homesIn("Construction of 3, Four Storey Dwellings")).toBe(3);
    expect(homesIn("Construction of Two Storey Dwelling & Detached Carport")).toBe(1);
    expect(homesIn("Construction of multi-residential development (6 dwellings and 2 apartments)")).toBeUndefined();
    expect(homesIn("Construction of a new apartment building")).toBeUndefined();
  });
});
