import { describe, expect, test } from "vitest";
import type { StoredProject } from "../types";
import { communes, districtFromPostcode, districtName, isLotId, lotIdFromParts } from "./communes";
import type { Parcel } from "./parcels";
import { latestPerPlace, namedParcel, withClearedSites } from "./permit-projects";
import {
  changedSpace, isBigConversion, isCurrent, kindOf, likelyFloors, mergePermits, monthBefore, permitUrl, realDay, stageOf, type Permit,
} from "./sitadel";

const now = Date.parse("2026-12-24");
const permit = (changes: Partial<Permit>): Permit => ({
  id: "PC0693872500088", status: "2", isNew: true, created: 0, changed: 0,
  houseNumber: "2", street: "AVENUE DEBOURG", postcode: "69007", section: "BZ", lot: "291", ...changes,
});

describe("stages", () => {
  test("a reported start of works is still only a permit", () => {
    expect(stageOf(permit({ status: "2" }), now)).toBe("approved_to_build");
    expect(stageOf(permit({ status: "5" }), now)).toBe("approved_to_build");
  });

  test("canceled permits and long finished works are left out", () => {
    expect(stageOf(permit({ status: "4" }), now)).toBeNull();
    expect(stageOf(permit({ status: "6", finishedOn: "2026-05-01" }), now)).toBe("finished");
    expect(stageOf(permit({ status: "6", finishedOn: "2025-05-01" }), now)).toBeNull();
    expect(stageOf(permit({ status: "6" }), now)).toBeNull();
  });

  test("a demolition permit is over after three years", () => {
    expect(stageOf(permit({ id: "PD0693872500001", permittedOn: "2025-01-10" }), now)).toBe("approved_to_build");
    expect(stageOf(permit({ id: "PD0693872200001", permittedOn: "2022-01-10" }), now)).toBeNull();
  });
});

describe("old permits", () => {
  const dates = { id: "PC0693872100088", homes: 40 };

  test("a permit lapses after five years at most", () => {
    expect(isCurrent({ ...dates, permittedOn: "2022-02-01" }, now)).toBe(true);
    expect(isCurrent({ ...dates, permittedOn: "2021-12-01" }, now)).toBe(false);
  });

  test("a house is finished or forgotten after three", () => {
    expect(isCurrent({ ...dates, isNew: true, homes: 1, permittedOn: "2023-10-01" }, now)).toBe(false);
    expect(isCurrent({ ...dates, isNew: true, homes: 1, permittedOn: "2024-02-01" }, now)).toBe(true);
    expect(isCurrent({ ...dates, isNew: false, homes: 1, permittedOn: "2023-10-01" }, now)).toBe(true);
  });

  test("works that began not long ago still go on", () => {
    expect(isCurrent({ ...dates, permittedOn: "2020-02-07", startedOn: "2026-08-19" }, now)).toBe(true);
    expect(isCurrent({ ...dates, permittedOn: "2018-10-05", startedOn: "2019-03-01" }, now)).toBe(false);
  });

  test("without a decision date, the day of filing counts", () => {
    expect(isCurrent({ ...dates, filedOn: "2020-01-01" }, now)).toBe(false);
  });
});

test("impossible dates are dropped", () => {
  expect(realDay("2023-11-08", now)).toBe("2023-11-08");
  expect(realDay("1123-11-08", now)).toBeUndefined();
  expect(realDay("2027-11-08", now)).toBeUndefined();
  expect(realDay("2023-02-31", now)).toBeUndefined();
  expect(realDay("", now)).toBeUndefined();
});

describe("kinds", () => {
  test("a house may be small, a building without homes may not", () => {
    expect(kindOf(permit({ created: 80, homes: 1 }))).toBe("new_building");
    expect(kindOf(permit({ created: 80 }))).toBeNull();
    expect(kindOf(permit({ created: 400 }))).toBe("new_building");
  });

  test("a new building needs a permit, not just a declaration", () => {
    expect(kindOf(permit({ id: "DP0693872500088", created: 400 }))).toBeNull();
  });

  test("only big changes to a building count", () => {
    expect(kindOf(permit({ isNew: false, changed: 120, homes: 2 }))).toBeNull();
    expect(kindOf(permit({ isNew: false, homes: 12 }))).toBe("conversion");
    expect(isBigConversion({ created: 0, changed: 640 })).toBe(true);
  });

  test("space that keeps its use has not changed", () => {
    expect(changedSpace({ SURF_BUR_TRANSFORMEE: "900", SURF_BUR_ISSUE_TRANSFO: "900" })).toBe(0);
    expect(changedSpace({ SURF_BUR_TRANSFORMEE: "900", SURF_COM_ISSUE_TRANSFO: "850" })).toBe(850);
  });
});

test("a building in two lists keeps what each of them knows", () => {
  const merged = mergePermits(permit({ homes: 12, created: 900 }), permit({ floors: 5, changed: 300 }));
  expect(merged).toMatchObject({ homes: 12, floors: 5, created: 900, changed: 300 });
});

test("impossible floor counts are dropped", () => {
  expect(likelyFloors(16, 69)).toBe(16);
  expect(likelyFloors(1, 1)).toBe(1);
  expect(likelyFloors(1, 40)).toBeUndefined();
  expect(likelyFloors(150)).toBeUndefined();
});

test("the edition before January is December", () => {
  expect(monthBefore("2026-12")).toBe("2026-11");
  expect(monthBefore("2027-01")).toBe("2026-12");
});

test("links to the register never ask for the applicant", () => {
  const url = permitUrl("PC0693872500088", "new_building", true);
  expect(url).toContain("0693872500088");
  expect(url).not.toMatch(/DENOM|SIREN|SIRET|_DEM\b/);
  const recent = permitUrl("PC0693872500088", "new_building", true, "2026-11-20", now);
  expect(recent).toContain("0693872500088");
  expect(recent).not.toMatch(/DENOM|SIREN|SIRET|_DEM\b/);
});

test("a permit is shown in the public table, unless it is too new for it", () => {
  expect(permitUrl("PC0693872500088", "new_building", true, "2025-06-01", now)).toMatch(/^https:\/\/explore\.data\.gouv\.fr/);
  expect(permitUrl("PD0693872500088", "demolition", false, "2025-06-01", now)).toContain("NUM_PD__exact=0693872500088");
  expect(permitUrl("PC0693872500088", "new_building", true, "2026-11-20", now)).toContain("millesime=2026-11");
});

test("arrondissements", () => {
  expect(districtName(communes.paris, "75101")).toBe("1er arrondissement");
  expect(districtName(communes.lyon, "69383")).toBe("3e arrondissement");
  expect(districtName(communes.paris, "92012")).toBeNull();
  expect(districtFromPostcode(communes.paris, "75116")).toBe("75116");
  expect(districtFromPostcode(communes.marseille, "13008")).toBe("13208");
  expect(districtFromPostcode(communes.lyon, "69000")).toBeNull();
});

test("parcel numbers get their zeros back", () => {
  expect(lotIdFromParts("75101", "000", "A", "66")).toBe("751010000A0066");
  expect(lotIdFromParts("75101", "000", "", "66")).toBeNull();
  expect(isLotId(communes.marseille, "132018030A0245")).toBe(true);
  expect(isLotId(communes.paris, "132018030A0245")).toBe(false);
});

const project = (changes: Partial<StoredProject>): StoredProject => ({
  id: "PC1", kind: "new_building", stage: "approved_to_build", address: "2 Avenue Debourg", district: "7e arrondissement",
  lat: 45.73, lon: 4.82, lotId: "69387000BZ0291", ...changes,
});

test("plans filed twice for one building count once", () => {
  const first = { project: project({ permittedOn: "2023-01-01" }), detail: "BV40" };
  const again = { project: project({ id: "PC2", permittedOn: "2025-01-01" }), detail: "BV40" };
  const nextDoor = { project: project({ id: "PC3", permittedOn: "2024-01-01" }), detail: "BV42" };
  expect(latestPerPlace([first, again, nextDoor]).map(({ id }) => id)).toEqual(["PC2", "PC3"]);
});

test("a demolition only counts where something new is coming", () => {
  const cleared = project({ id: "PD1", kind: "demolition" });
  const elsewhere = project({ id: "PD2", kind: "demolition", lotId: "69387000BZ0001" });
  expect(withClearedSites([project({}), cleared, elsewhere]).map(({ id }) => id)).toEqual(["PC1", "PD1"]);
});

test("of parcels with the same number, the one on the street counts", () => {
  const parcel = (id: string, west: number): Parcel => ({
    id,
    shape: { type: "Polygon", coordinates: [[[west, 43], [west + 0.001, 43], [west + 0.001, 43.001], [west, 43.001], [west, 43]]] },
  });
  const both = [parcel("132018010D0001", 5.3), parcel("132018020D0001", 5.4)];
  expect(namedParcel(both, [{ lat: 43.0005, lon: 5.4012 }])?.id).toBe("132018020D0001");
  expect(namedParcel(both, [{ lat: 43.0005, lon: 5.35 }])).toBeNull();
  expect(namedParcel(both)).toBeNull();
  expect(namedParcel([both[0]])?.id).toBe("132018010D0001");
});
