import { expect, it } from "vitest";
import { dallas } from "../dallas";
import { countedOnce, isMinor, isNewBuilding, isProbablyDone, isWholeDemolition, pastDay, projectsIn, siteAddress } from "./permits";
import type { Filing } from "./sites";

it("keeps the building and leaves out the apartment", () => {
  expect(siteAddress("8751 STATE HWY 151, City of San Antonio, TX 78245")).toBe("8751 State Hwy 151");
  expect(siteAddress("430 W 2ND AVE SFR")).toBe("430 West 2nd Avenue");
  expect(siteAddress("2021 GALLATIN PIKE N 280")).toBe("2021 Gallatin Pike N");
  expect(siteAddress("7807 E MAIN ST G25")).toBe("7807 East Main Street");
  expect(siteAddress("1141 ESPLANADE AVE -")).toBe("1141 Esplanade Avenue");
  expect(siteAddress("500 S LOOP 12")).toBe("500 South Loop 12");
  expect(siteAddress("12 AVENUE C")).toBe("12 Avenue C");
  expect(siteAddress("4550 LOT ST")).toBe("4550 Lot Street");
  expect(siteAddress("No Address")).toBeNull();
  expect(siteAddress(null)).toBeNull();
});

it("goes by whatever is named first", () => {
  expect(isMinor("Detached garage for a new house")).toBe(true);
  expect(isMinor("New single family house with garage")).toBe(false);
  expect(isMinor("AFF - 13039 SW 410 - Carport C2 - The Orion Apartments")).toBe(true);
  expect(isMinor("New self storage building")).toBe(false);
  expect(isMinor("")).toBe(false);
});

it("only believes in a new building when the text leaves no doubt", () => {
  expect(isNewBuilding("NO Expedite Fees Applicable- 62-unit multi-family senior living, new construction apartments")).toBe(true);
  expect(isNewBuilding("ERECT A 2-STORY FRAME 2-FAMILY DWELLING.")).toBe(true);
  expect(isNewBuilding("Construction of new MODULAR wood-framed, slab on grade, 2-story house for sale on vacant site")).toBe(true);
  expect(isNewBuilding("Erect a new cooler addition at rear of an existing tavern")).toBe(false);
  expect(isNewBuilding("Add washer/dryer draining for 4 units")).toBe(false);
  expect(isNewBuilding("Kitchen renovation to include new lighting in the house")).toBe(false);
});

it("tells a whole demolition from a garage", () => {
  expect(isWholeDemolition("Demolish to grade existing 2-story frame 1-family dwelling and detached garage")).toBe(true);
  expect(isWholeDemolition("Demolish detached garage")).toBe(false);
  expect(isWholeDemolition("Interior demolition of office building")).toBe(false);
  expect(isWholeDemolition("")).toBe(true);
});

it("takes old permits for finished, houses sooner than towers", () => {
  const today = new Date("2026-12-25");
  expect(isProbablyDone("2024-06-01", 1, today)).toBe(true);
  expect(isProbablyDone("2024-06-01", 200, today)).toBe(false);
  expect(isProbablyDone("2024-06-01", undefined, today)).toBe(false);
  expect(isProbablyDone("2022-06-01", 200, today)).toBe(true);
  expect(pastDay("2027-06-14", "2026-12-25")).toBeUndefined();
});

it("counts the homes of a complex once", () => {
  const building = (address: string, homes: number, lat = 32.7) =>
    ({ id: address, kind: "new_building", stage: "approved_to_build", address, district: "Fort Worth", homes, lat, lon: -97.3 }) as const;
  const homesOf = (...buildings: ReturnType<typeof building>[]) => countedOnce(buildings).map(({ homes }) => homes);
  expect(homesOf(building("4900 Avenue G", 302), building("5000 Avenue G", 302, 32.701))).toEqual([302, undefined]);
  expect(homesOf(building("4900 Avenue G", 302), building("1 Main Street", 302, 32.8))).toEqual([302, 302]);
  expect(homesOf(building("1 Main Street", 36), building("3 Main Street", 36))).toEqual([36, 36]);
});

it("shows a permit once, and none that lie outside the city", () => {
  const filing = (project: Partial<Filing["project"]>): Filing => {
    const address = project.address ?? "1 Main Street";
    return {
      keys: [address],
      project: { id: "a", kind: "new_building", stage: "approved_to_build", address, district: "Dallas", permittedOn: "2099-01-01", ...dallas.center, ...project },
    };
  };
  expect(projectsIn(dallas, [filing({}), filing({ address: "3 Main Street" })])).toHaveLength(1);
  expect(projectsIn(dallas, [filing({ lat: 40 })])).toHaveLength(0);
  expect(projectsIn(dallas, [filing({ permittedOn: "2015-01-01" })])).toHaveLength(0);
});
