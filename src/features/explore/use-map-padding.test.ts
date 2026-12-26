import { expect, it } from "vitest";
import { sheetPadding } from "./use-map-padding";

it("leaves room for the map, also on a phone on its side", () => {
  expect(sheetPadding(800)).toBe(212);
  for (const screen of [240, 280, 320, 360, 400]) expect(screen - 72 - sheetPadding(screen)).toBeGreaterThanOrEqual(120);
  expect(sheetPadding(100)).toBe(0);
});
