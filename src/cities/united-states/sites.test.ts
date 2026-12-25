import { describe, expect, it } from "vitest";
import type { StoredProject } from "../types";
import { onePerSite, stillToCome } from "./sites";

const project = (part: Partial<StoredProject>): StoredProject => ({
  id: "1", kind: "new_building", stage: "proposed", address: "1 Main Street", district: "Boston", lat: 42, lon: -71, ...part,
});
const today = new Date("2026-12-25");

describe("stillToCome", () => {
  it("lets the permit speak, with the first filing date", () => {
    const plan = project({ id: "plan", filedOn: "2023-01-01", homes: 90 });
    const permit = project({ id: "permit", stage: "approved_to_build", filedOn: "2024-01-01", permittedOn: "2025-01-01", homes: 80 });
    expect(stillToCome([plan, permit], today)).toMatchObject({ id: "permit", homes: 80, filedOn: "2023-01-01", permittedOn: "2025-01-01" });
  });

  it("does not add up the same homes on two permits", () => {
    const permit = { stage: "approved_to_build" as const, permittedOn: "2025-01-01", homes: 31 };
    expect(stillToCome([project({ ...permit, id: "foundation" }), project({ ...permit, floors: 5 })], today)).toMatchObject({ homes: 31, floors: 5 });
  });

  it("does not revive plans that were already built, but shows newer ones", () => {
    const built = project({ stage: "finished", filedOn: "2022-01-01", permittedOn: "2023-01-01" });
    expect(stillToCome([built, project({ filedOn: "2022-06-01" })], today)).toBeNull();
    expect(stillToCome([built, project({ id: "next", filedOn: "2026-06-01" })], today)?.id).toBe("next");
  });

  it("forgets old demolitions", () => {
    const demolition = { kind: "demolition" as const, stage: "approved_to_build" as const };
    expect(stillToCome([project({ ...demolition, permittedOn: "2023-01-01" })], today)).toBeNull();
    expect(stillToCome([project({ ...demolition, permittedOn: "2026-01-01" })], today)).not.toBeNull();
  });

  it("does not give a campus of many buildings one height", () => {
    expect(stillToCome([project({ floors: 9, homes: 2699 })], today)?.floors).toBeUndefined();
  });
});

it("onePerSite keeps a demolition apart from what replaces it", () => {
  const filings = [project({ id: "new" }), project({ id: "old", kind: "demolition", filedOn: "2099-01-01" }), project({ id: "same" })];
  expect(onePerSite(filings.map((filing) => ({ project: filing, keys: ["1 Main Street"] })))).toHaveLength(2);
});
