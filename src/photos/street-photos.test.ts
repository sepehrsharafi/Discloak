import { expect, it } from "vitest";
import type { Building } from "@/cities/france/buildings";
import { directionsOf, isPanorama, viewsOf } from "./street-photos";

const door = { lat: 45.75, lon: 4.85 };
const METER = 1 / 111_195;
const [west, east] = [door.lon - 15 * METER, door.lon + 15 * METER];

/** A wide front with its door in the middle, seen from the south. */
const target: Building = {
  id: "target",
  isLight: false,
  height: 12,
  shape: {
    type: "Polygon",
    coordinates: [[[west, door.lat], [east, door.lat], [east, door.lat + 10 * METER], [west, door.lat + 10 * METER], [west, door.lat]]],
  },
};

const photo = (id: string, metersSouth: number, year: number, { azimuth = 0, view = 360, accuracy = 2 as number | null } = {}) => ({
  server: "ign" as const,
  feature: {
    id,
    geometry: { coordinates: [door.lon, door.lat - metersSouth * METER] as [number, number] },
    properties: {
      datetime: `${year}-05-01T10:00:00Z`,
      license: "etalab-2.0",
      "view:azimuth": azimuth,
      "quality:horizontal_accuracy": accuracy ?? undefined,
      "pers:interior_orientation": { field_of_view: view },
    },
  },
});

const idsOf = (found: ReturnType<typeof photo>[], building = target) =>
  viewsOf(found, building, door, [building]).map(({ feature }) => feature.id);

it("puts the fullest view of the recent photos first", () => {
  expect(idsOf([photo("far", 18, 2025), photo("near", 9, 2023), photo("old", 9, 2016)])).toEqual(["near", "far"]);
});

it("turns from where the camera was facing to the building", () => {
  expect(viewsOf([photo("a", 10, 2025, { azimuth: 90 })], target, door, [target])[0].yaw).toBe(270);
});

it("leaves out photos that do not look all around", () => {
  expect(idsOf([photo("flat", 10, 2025, { view: 70 })])).toEqual([]);
});

it("only trusts cameras that know where they are", () => {
  expect(idsOf([photo("bike", 10, 2025, { accuracy: 4 }), photo("unknown", 10, 2025, { accuracy: null })])).toEqual([]);
});

it("does not show what stood there before", () => {
  const photos = [photo("before", 10, 2021), photo("after", 10, 2024)];
  expect(idsOf(photos, { ...target, since: "2023-01-01" })).toEqual(["after"]);
});

it("looks for the wall above parked cars and below the roof", () => {
  const front = [{ bearing: 350, distance: 10 }];
  const directions = directionsOf({ yaw: 30, aim: { bearing: 0, share: 1, front } }, 7);
  expect(new Set(directions.map(({ yaw }) => yaw))).toEqual(new Set([20]));
  expect(Math.min(...directions.map(({ up }) => up))).toBeGreaterThan(2);
  expect(Math.max(...directions.map(({ up }) => up))).toBeLessThan(27);
});

it("only fetches photos from the known servers", () => {
  expect(isPanorama("ign", "5cb3e34a-230b-423f-a56d-5c1de01bd6ad")).toBe(true);
  expect(isPanorama("elsewhere", "5cb3e34a-230b-423f-a56d-5c1de01bd6ad")).toBe(false);
  expect(isPanorama("ign", "../../secret")).toBe(false);
});
