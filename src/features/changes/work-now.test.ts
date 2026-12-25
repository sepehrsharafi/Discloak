import { describe, expect, it } from "vitest";
import type { WorkWindow } from "@/cities/types";
import { groupBySite, hoursByDay } from "./work-now";

const window = (siteAddress: string, startsAt: string, endsAt: string): WorkWindow => ({
  siteAddress, startsAt, endsAt, lat: 40.7, lon: -74,
});

describe("groupBySite", () => {
  it("joins permits that overlap at one site", () => {
    const [site] = groupBySite(
      [
        window("A", "2026-12-24T18:00:00", "2026-12-24T21:00:00"),
        window("A", "2026-12-24T18:00:00", "2026-12-24T23:00:00"),
        window("A", "2026-12-26T09:00:00", "2026-12-26T17:00:00"),
      ],
      "2026-12-24T19:30:00",
    );
    expect(site.windows.map(({ endsAt }) => endsAt)).toEqual(["2026-12-24T23:00:00", "2026-12-26T17:00:00"]);
    expect(site.until).toBe("23:00");
  });

  it("only says until when a permit covers this moment", () => {
    const sites = groupBySite([window("A", "2026-12-24T18:00:00", "2026-12-24T21:00:00")], "2026-12-24T21:00:00");
    expect(sites[0].until).toBeUndefined();
  });
});

it("lists the hours that are left, day by day", () => {
  const windows = [
    window("A", "2026-12-24T03:00:00", "2026-12-24T07:00:00"),
    window("A", "2026-12-24T18:00:00", "2026-12-24T22:00:00"),
    window("A", "2026-12-25T03:00:00", "2026-12-25T07:00:00"),
    window("A", "2026-12-25T18:00:00", "2026-12-25T22:00:00"),
    window("A", "2026-12-28T18:00:00", "2026-12-28T22:00:00"),
    window("A", "2026-12-29T18:00:00", "2026-12-29T22:00:00"),
  ];
  expect(hoursByDay(windows, "2026-12-24T13:00:00")).toEqual([
    ["Today", "18:00–22:00"],
    ["Friday", "03:00–07:00, 18:00–22:00"],
    ["Monday to Tuesday", "18:00–22:00"],
  ]);
});
