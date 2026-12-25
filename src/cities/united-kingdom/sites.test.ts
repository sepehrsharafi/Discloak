import { expect, test } from "vitest";
import { withoutRepeats, type Site } from "./sites";

const site = (id: string, changes: Partial<Site>): Site => ({
  id,
  kind: "new_building",
  stage: "plans_approved",
  address: "143 Erith Road",
  point: { lat: 51.46, lon: 0.15 },
  isPhase: false,
  ...changes,
});
const ids = (sites: Site[]) => withoutRepeats(sites).map(({ id }) => id);

test("the application that is furthest along speaks for its site", () => {
  expect(ids([site("proposed", { stage: "proposed" }), site("started", { stage: "approved_to_build" })])).toEqual(["started"]);
  expect(ids([site("2024", { filedOn: "2024-01-01" }), site("2025", { filedOn: "2025-01-01" })])).toEqual(["2025"]);
});

test("a phase gives way to the plan it belongs to", () => {
  expect(ids([site("phase", { isPhase: true, filedOn: "2026-01-01" }), site("plan", { filedOn: "2022-01-01" })])).toEqual(["plan"]);
});

test("neighbors, and a demolition before the new building, stay", () => {
  const next = { address: "145 Erith Road", point: { lat: 51.4602, lon: 0.15 } };
  expect(ids([site("143", {}), site("145", next)])).toHaveLength(2);
  expect(ids([site("new", {}), site("old", { kind: "demolition" })])).toHaveLength(2);
});

test("the land behind a house counts as the same site only close by", () => {
  const behind = (lat: number) => site("behind", { address: "Land rear of 143 Erith Road", point: { lat, lon: 0.15 } });
  expect(ids([site("house", {}), behind(51.46015)])).toHaveLength(1);
  expect(ids([site("house", {}), behind(51.4605)])).toHaveLength(2);
});
