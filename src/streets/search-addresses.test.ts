import { beforeEach, expect, it, vi } from "vitest";
import { newYork } from "@/cities/new-york";
import { projectPlaces } from "@/cities/project-store";
import type { CitySource, Place } from "@/cities/types";
import { searchAddresses, suggestStreets } from "./search-addresses";
import { findElsewhere } from "./second-source";
import { createStreetIndex } from "./street-index";
import { streetsOf } from "./street-store";

vi.mock("@/cities/project-store", () => ({ projectPlaces: vi.fn() }));
vi.mock("./second-source", () => ({ findElsewhere: vi.fn() }));
vi.mock("./street-store", () => ({ streetsOf: vi.fn() }));

const at = { lat: 40.7, lon: -74, district: "Brooklyn" };
const house = (label: string): Place => ({ label, ...at });
const list = new Map([["103 Schermerhorn Street", house("103 Schermerhorn Street")]]);
const searchPlaces = vi.fn(async (query: string) => [list.get(query)].filter((place) => place !== undefined));
const source = { searchPlaces } as unknown as CitySource;
const search = async (query: string) => (await searchAddresses(newYork, source, query)).map(({ label, isStreet }) => (isStreet ? `[${label}]` : label));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(findElsewhere).mockResolvedValue([]);
  vi.mocked(projectPlaces).mockResolvedValue([]);
  vi.mocked(streetsOf).mockResolvedValue(createStreetIndex([{ name: "Schermerhorn Street", size: 4, ...at }]));
});

it("asks nobody else when the city knows the address", async () => {
  expect(await search("103 Schermerhorn Street")).toEqual(["103 Schermerhorn Street"]);
  expect(searchPlaces).toHaveBeenCalledTimes(1);
  expect(findElsewhere).not.toHaveBeenCalled();
});

it("finds the house in spite of a typing mistake", async () => {
  expect(await search("103 schremerhorn street")).toEqual(["103 Schermerhorn Street"]);
});

it("asks another source for a house the city does not list, and offers the street when nobody has it", async () => {
  vi.mocked(findElsewhere).mockResolvedValueOnce([house("107 Schermerhorn Street")]);
  expect(await search("107 schermerhorn st")).toEqual(["107 Schermerhorn Street"]);
  expect(await search("999 schermerhorn st")).toEqual(["[Schermerhorn Street]"]);
});

it("always finds our own projects, but no others with the same number", async () => {
  vi.mocked(projectPlaces).mockResolvedValueOnce([house("107 Schermerhorn St"), house("107 Pine Street")]);
  expect(await search("107 schremerhorn")).toEqual(["107 Schermerhorn St"]);
  expect(findElsewhere).not.toHaveBeenCalled();
});

it("trusts the city about a street that is not on the map yet", async () => {
  searchPlaces.mockResolvedValueOnce([house("5 Schermer Street")]);
  expect(await search("5 schermer street")).toEqual(["5 Schermer Street"]);
});

it("does not ask others about half a name", async () => {
  expect(await search("107 scherm")).toEqual(["[Schermerhorn Street]"]);
  expect(findElsewhere).not.toHaveBeenCalled();
});

it("does not take a house on a similar street for an answer", async () => {
  vi.mocked(streetsOf).mockResolvedValue(createStreetIndex(["Castle Boulevard", "Castle Gate"].map((name) => ({ name, size: 4, ...at }))));
  searchPlaces.mockResolvedValue([house("15 Castle Gate")]);
  expect(await search("15 Castle Boulevard")).toEqual(["[Castle Boulevard]", "15 Castle Gate"]);
  searchPlaces.mockResolvedValue([house("15 South Castle Boulevard")]);
  expect(await search("15 Castle Boulevard")).toEqual(["15 South Castle Boulevard"]);
  searchPlaces.mockImplementation(async (query) => [list.get(query)].filter((place) => place !== undefined));
});

it("keeps Gloucester Road apart from Gloucester Road North", async () => {
  vi.mocked(streetsOf).mockResolvedValue(createStreetIndex(["Gloucester Road", "Gloucester Road North"].map((name) => ({ name, size: 4, ...at }))));
  searchPlaces.mockResolvedValueOnce([house("30 Gloucester Road North")]);
  expect(await search("30 Gloucester Road")).toEqual(["[Gloucester Road]", "30 Gloucester Road North"]);
});

it("puts a building with a name before streets that only begin like it", async () => {
  vi.mocked(streetsOf).mockResolvedValue(createStreetIndex([{ name: "Empire Boulevard", size: 4, ...at }]));
  searchPlaces.mockResolvedValueOnce([{ ...house("Empire State Building"), lotId: "1" }]);
  expect(await search("empire state building")).toEqual(["Empire State Building", "[Empire Boulevard]"]);
});

it("offers the street when there is no number", async () => {
  expect(await search("schermerhorn")).toEqual(["[Schermerhorn Street]"]);
});

it("does not wait for a city that takes too long", async () => {
  vi.useFakeTimers();
  searchPlaces.mockImplementation(() => new Promise(() => {}));
  vi.mocked(findElsewhere).mockResolvedValueOnce([house("107 Schermerhorn Street")]);
  const answer = search("107 Schermerhorn Street");
  // Long before the city would have run out of time.
  await vi.advanceTimersByTimeAsync(1_100);
  expect(await answer).toEqual(["107 Schermerhorn Street"]);
  searchPlaces.mockImplementation(async (query) => [list.get(query)].filter((place) => place !== undefined));
  vi.useRealTimers();
});

it("suggests streets without asking anyone", async () => {
  expect((await suggestStreets(newYork, "103 schremerhorn")).map(({ label }) => label)).toEqual(["Schermerhorn Street"]);
  expect(searchPlaces).not.toHaveBeenCalled();
});

it("still answers while one source is down, and says so when all are", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  searchPlaces.mockRejectedValueOnce(new Error("timeout"));
  expect(await search("schermerhorn")).toEqual(["[Schermerhorn Street]"]);
  vi.mocked(streetsOf).mockRejectedValueOnce(new Error("database asleep"));
  expect(await search("103 Schermerhorn Street")).toEqual(["103 Schermerhorn Street"]);
  vi.mocked(streetsOf).mockRejectedValueOnce(new Error("database asleep"));
  searchPlaces.mockRejectedValueOnce(new Error("timeout"));
  await expect(search("103 Schermerhorn Street")).rejects.toThrow("timeout");
});
