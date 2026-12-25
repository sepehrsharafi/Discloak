import { describe, expect, it } from "vitest";
import { readAddress } from "./addresses";
import { type Development, groupDevelopments, isStale, kindOfDevelopment, replaces, withoutAmendments, yearsOnList } from "./developments";

const row = (development_key: string, status: string, town_planning_application: string, more: object = {}) => ({
  development_key,
  status,
  town_planning_application,
  year_completed: null,
  street_address: "559-577 King Street WEST MELBOURNE VIC 3003",
  property_id: "105347",
  floors_above: 9,
  resi_dwellings: 105,
  student_accommodation_units: 0,
  hotels_serviced_apartments: 0,
  office_flr: 0,
  retail_flr: 0,
  industrial_flr: 0,
  storage_flr: 0,
  education_flr: 0,
  hospital_flr: 0,
  recreation_flr: 0,
  community_flr: 0,
  latitude: -37.80696616,
  longitude: 144.9497506,
  ...more,
});

describe("groupDevelopments", () => {
  it("joins the buildings of one application", () => {
    const [project, ...rest] = groupDevelopments([
      row("X0014004", "UNDER CONSTRUCTION", "TPM-2022-20"),
      row("X0014005", "UNDER CONSTRUCTION", "TPM-2022-20", { floors_above: 6, resi_dwellings: 44 }),
    ]);
    expect(rest).toEqual([]);
    expect(project).toMatchObject({ keys: ["X0014004", "X0014005"], stage: "approved_to_build", floors: 9, homes: 149 });
  });

  it("keeps phases with another status apart and leaves out what is only an idea", () => {
    const stages = groupDevelopments([
      row("X0013004", "APPROVED", "TPM-2022-10"),
      row("X0013005", "UNDER CONSTRUCTION", "TPM-2022-10"),
      row("X0013006", "MOOTED", "TPM-2022-10"),
    ]).map(({ stage }) => stage);
    expect(stages).toEqual(["plans_approved", "approved_to_build"]);
  });
});

it("yearsOnList dates an old application by its neighbors", () => {
  const years = yearsOnList([
    row("X0017902", "APPROVED", "TPMR-2016-21/E"),
    row("X0017901", "APPLIED", "TP-2026-171"),
    row("X000769", "APPROVED", "TPM-2014-19/A"),
  ]);
  expect(years.get("X0017902")).toBe(2026);
  expect(years.get("X000769")).toBe(2014);
});

const plan = (more: Partial<Development>): Development => ({
  keys: ["X0015000"],
  stage: "plans_approved",
  address: readAddress("204-208 Queensberry Street CARLTON VIC 3053")!,
  point: { lat: -37.8042, lon: 144.9621 },
  application: "TP-2017-85",
  amendment: "",
  since: 2024,
  forStudents: false,
  hotelRooms: 0,
  floorSpace: 0,
  sheds: 0,
  ...more,
});

describe("withoutAmendments", () => {
  it("keeps the approved plan until its amendment is approved too", () => {
    const approved = plan({ amendment: "" });
    expect(withoutAmendments([approved, plan({ stage: "proposed", amendment: "A" })])).toEqual([approved]);
    const amended = plan({ amendment: "A" });
    expect(withoutAmendments([approved, amended])).toEqual([amended]);
  });

  it("keeps two towers that are under way, and other sites of one application", () => {
    const towers = [plan({ stage: "approved_to_build", amendment: "C" }), plan({ stage: "approved_to_build", amendment: "D" })];
    expect(withoutAmendments(towers)).toEqual(towers);
    const sites = [plan({}), plan({ amendment: "A", point: { lat: -37.8142, lon: 144.9376 } })];
    expect(withoutAmendments(sites)).toEqual(sites);
  });
});

describe("replaces", () => {
  const office = plan({ application: "TPM-2020-18", since: 2020, floors: 17 });
  const housing = plan({ application: "TP-2018-1125", since: 2026, floors: 19 });

  it("takes the later of two plans for one address", () => {
    expect(replaces(housing, office, false)).toBe(true);
    expect(replaces(office, housing, false)).toBe(false);
  });

  it("keeps the plan next to a small or less certain one", () => {
    expect(replaces({ ...housing, floors: 1 }, office, false)).toBe(false);
    expect(replaces({ ...housing, floors: 1 }, office, true)).toBe(true);
    expect(replaces({ ...housing, stage: "proposed" }, office, false)).toBe(false);
    expect(replaces(housing, { ...office, stage: "approved_to_build" }, false)).toBe(false);
  });
});

it("isStale only drops old plans without a start", () => {
  expect(isStale(plan({ since: 2017 }))).toBe(true);
  expect(isStale(plan({ since: 2017, stage: "approved_to_build" }))).toBe(false);
  expect(isStale(plan({ since: 2021 }))).toBe(false);
});

describe("kindOfDevelopment", () => {
  it("calls it a conversion when a building of that height is already there", () => {
    expect(kindOfDevelopment(plan({ floors: 3, homes: 14 }), 3)).toBe("conversion");
    expect(kindOfDevelopment(plan({ floors: 10, hotelRooms: 208 }), 9)).toBe("conversion");
  });

  it("calls it a new building otherwise", () => {
    expect(kindOfDevelopment(plan({ floors: 3, homes: 14 }), 2)).toBe("new_building");
    expect(kindOfDevelopment(plan({ floors: 53, homes: 510 }), 54)).toBe("new_building");
    expect(kindOfDevelopment(plan({ floors: 26 }), undefined)).toBe("new_building");
  });

  it("leaves out small changes and unclear sheds", () => {
    expect(kindOfDevelopment(plan({ floors: 1, hotelRooms: 5 }), 20)).toBeNull();
    expect(kindOfDevelopment(plan({ floors: 1, sheds: 9_571 }), 1)).toBeNull();
    expect(kindOfDevelopment(plan({ floors: undefined }), undefined)).toBeNull();
  });
});
