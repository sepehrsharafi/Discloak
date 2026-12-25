import { describe, expect, it } from "vitest";
import { biggestOf, sizeOf } from "./size";

describe("the building that stands out", () => {
  const house = { homes: 1 };
  const tower = { floors: 30, homes: 240 };

  it("is the tallest one", () => {
    expect(biggestOf([{ floors: 6 }, tower, house])).toEqual({ item: tower, unit: "floors" });
  });

  it("is the one with the most homes when its height is unknown", () => {
    const unknown = { homes: 633 };
    expect(biggestOf([{ floors: 6, homes: 80 }, unknown, house])).toEqual({ item: unknown, unit: "homes" });
    expect(biggestOf([house])).toEqual({ item: house, unit: "homes" });
  });

  it("is nothing when nothing is known", () => {
    expect(biggestOf([])).toBeNull();
    expect(biggestOf([{}])).toBeNull();
  });
});

it("says one floor, not one floors", () => {
  expect(sizeOf({ floors: 1 })).toEqual({ value: 1, unit: "floor" });
  expect(sizeOf({ homes: 2 })).toEqual({ value: 2, unit: "homes" });
});
