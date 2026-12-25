import { describe, expect, it } from "vitest";
import { groupBySharedKeys, monthsAgo } from "./records";

describe("groupBySharedKeys", () => {
  it("joins items through a third one", () => {
    const groups = groupBySharedKeys([["a"], ["b"], ["a", "b"], ["c"]], (keys) => keys);
    expect(groups.map((group) => group.length).sort()).toEqual([1, 3]);
  });
});

describe("monthsAgo", () => {
  it("counts back over a year boundary", () => {
    expect(monthsAgo(14, new Date("2026-03-15T00:00:00Z"))).toBe("2025-01-15");
  });
});
