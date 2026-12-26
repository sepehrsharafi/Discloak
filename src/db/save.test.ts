import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { findOwner, findLinkedBuildings } from "@/cities/france/owners";
import { communes } from "@/cities/france/communes";
import { allAreas, allPages, allSlugs, areaOf, buildingsByCity, countBuildings, findArea, findPage, findProject, latestSync, nearbyProjects, nearestPages, projectPlaces, projectsInArea, tallestByCity } from "@/cities/project-store";
import { findLobbying } from "@/cities/toronto/lobbying";
import type { StoredProject } from "@/cities/types";
import { knownBuildingPhoto } from "@/photos/known-buildings";
import { addressKey } from "@/photos/address-key";
import { streetsOf } from "@/streets/street-store";
import { findStreets } from "@/streets/street-index";
import { checkComplete, createTables, saveLobbying, saveOwners, savePhotos, saveProjects, saveStreets } from "./save";

const database = new PGlite();
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/db", () => {
  const query = async (sql: string, values?: unknown[]) => (await database.query(sql, values)).rows;
  return { query, transaction: (work: (ask: typeof query) => Promise<void>) => work(query) };
});

const project = (id: string, address: string, more: Partial<StoredProject> = {}): StoredProject => ({
  id, address, kind: "new_building", stage: "approved_to_build", district: "Seattle", lat: 47.6, lon: -122.33, floors: 5, ...more,
});
const projects = [
  project("a", "1 Pine Street", { area: ["Downtown"], lotId: "7" }),
  project("b", "1 Pine Street", { stage: "proposed", floors: 9 }),
  project("c", "3 Pine Street", { kind: "demolition", lotId: "7", floors: undefined }),
  project("d", "9 Oak Street", { lat: 47.601, floors: 20, area: ["Downtown"] }),
  project("d", "11 Oak Street", { lat: 47.7 }),
  project("e", "5 Elm Street", { stage: "finished" }),
];

beforeAll(async () => {
  await createTables();
  await createTables();
  await saveProjects("seattle", "2026-12-25T10:00:00.000Z", projects);
});

describe("projects", () => {
  it("finds what is near and not finished, nearest first", async () => {
    const near = await nearbyProjects("seattle", { lat: 47.6, lon: -122.33 }, 500);
    expect(near.map(({ id }) => id).sort()).toEqual(["a", "b", "c", "d"]);
    expect(near.at(-1)).toMatchObject({ id: "d", distance: 111, pageSlug: "9-oak-street-seattle", city: "seattle" });
    expect(near.find(({ id }) => id === "c")?.pageSlug).toBeUndefined();
    expect(await latestSync("seattle")).toBe("2026-12-25T10:00:00.000Z");
    await expect(latestSync("nowhere")).rejects.toThrow("not in the database");
  });

  it("finds the projects with a house number", async () => {
    expect((await projectPlaces("seattle", "1")).map(({ label }) => label)).toEqual(["1 Pine Street", "1 Pine Street"]);
    expect((await projectPlaces("seattle", "3"))[0]).toEqual({ label: "3 Pine Street", district: "Seattle", lat: 47.6, lon: -122.33, lotId: "7" });
    expect(await projectPlaces("seattle", "5")).toEqual([]);
  });

  it("finds what is inside a drawn shape, the biggest first", async () => {
    // A triangle whose square around it holds all of them, but which leaves out the one in the north.
    const corners = [{ lat: 47.59, lon: -122.34 }, { lat: 47.71, lon: -122.34 }, { lat: 47.59, lon: -122.3 }];
    const { total, projects: inside } = await projectsInArea("seattle", [corners[0], { lat: 47.65, lon: -122.34 }, corners[2]]);
    expect(total).toBe(4);
    expect(inside.map(({ id }) => id)).toEqual(["d", "b", "a", "c"]);
    expect(inside[0]).toMatchObject({ pageSlug: "9-oak-street-seattle", city: "seattle" });
    expect((await projectsInArea("seattle", [corners[1], corners[2], { lat: 47.71, lon: -122.3 }])).total).toBe(1);
    expect(await projectsInArea("boston", corners)).toEqual({ total: 0, projects: [] });
  });

  it("makes one page per address, with everything else on the lot", async () => {
    const page = await findPage("seattle", "1-pine-street-seattle");
    expect(page?.main.id).toBe("a");
    expect(page?.related.map(({ id }) => id)).toEqual(["b", "c"]);
    expect(await findPage("seattle", "5-elm-street-seattle")).toBeNull();
    expect((await allPages("seattle")).map(({ main }) => main.address)).toEqual(["9 Oak Street", "1 Pine Street", "11 Oak Street"]);
    // The same address counts once, and what is finished or torn down not at all.
    expect(await countBuildings("seattle")).toBe(3);
    const [nearest] = await nearestPages("seattle", "1-pine-street-seattle", projects[0], 1);
    expect(nearest).toMatchObject({ distance: 111, page: { slug: "9-oak-street-seattle" } });
  });

  it("puts pages together by neighborhood", async () => {
    const downtown = { slug: "downtown", parts: ["Downtown"], district: "Seattle", buildings: 2 };
    expect(await allAreas("seattle")).toEqual([downtown]);
    expect(await areaOf("seattle", ["Downtown"])).toEqual(downtown);
    expect((await findArea("seattle", "downtown"))?.pages.map(({ main }) => main.id)).toEqual(["d", "a"]);
  });

  it("replaces a city and leaves the others alone", async () => {
    await saveProjects("boston", "2026-12-25T10:00:00.000Z", [project("x", "1 Main Street")]);
    await saveProjects("boston", "2026-12-26T10:00:00.000Z", [project("y", "2 Main Street", { floors: 3 })]);
    expect((await allPages("boston")).map(({ main }) => main.id)).toEqual(["y"]);
    await saveProjects("boston", "2026-12-27T10:00:00.000Z", [project("y", "2 Main Street", { floors: 4 })]);
    expect((await allPages("boston"))[0].main.floors).toBe(4);
    expect(await allPages("seattle")).toHaveLength(3);
  });
});

it("turns down a download that lost many projects, but not one that lost a few", async () => {
  const many = Array.from({ length: 10 }, (_, index) => project(`m${index}`, `${index + 1} Main Street`));
  await checkComplete("denver", []);
  await saveProjects("denver", "2026-12-25T10:00:00.000Z", many);
  await checkComplete("denver", many.slice(2));
  await expect(checkComplete("denver", many.slice(5))).rejects.toThrow("only 5 projects");
});

describe("for search engines", () => {
  it("lists every page, and dates only what changed", async () => {
    const before = await allSlugs("seattle");
    expect(before.areas).toEqual(["downtown"]);
    expect(before.projects.map(({ slug }) => slug)).toEqual(["9-oak-street-seattle", "1-pine-street-seattle", "11-oak-street-seattle"]);
    await saveProjects("seattle", "2026-12-26T10:00:00.000Z", projects.map((one) => (one.lat === 47.601 ? { ...one, floors: 21 } : one)));
    const after = await allSlugs("seattle");
    expect(after.projects[0].changedAt).not.toBe(before.projects[0].changedAt);
    expect(after.projects.slice(1)).toEqual(before.projects.slice(1));
  });

  it("knows how much each city is building, and what is tallest", async () => {
    expect(await buildingsByCity()).toMatchObject({ seattle: await countBuildings("seattle") });
    expect((await tallestByCity(1)).map(({ main }) => main.address)).toEqual(["9 Oak Street"]);
  });

  it("finds the page of an open project", async () => {
    expect(await findProject("seattle", "b")).toMatchObject({ id: "b", pageSlug: "1-pine-street-seattle" });
    expect(await findProject("seattle", "nope")).toBeNull();
  });
});

it("finds a photo by address, but not one in another part of town", async () => {
  const photo = { src: "s", takenOn: "2020", credit: "c", licence: "l", pageUrl: "p" };
  await savePhotos("seattle", [{ lat: 47.6, lon: -122.33, keys: [addressKey("1 Pine Street")!], ...photo }]);
  expect(await knownBuildingPhoto("seattle", { address: "1 Pine Street", lat: 47.6, lon: -122.33 })).toEqual(photo);
  expect(await knownBuildingPhoto("seattle", { address: "1 Pine Street", lat: 47.7, lon: -122.33 })).toBeNull();
});

it("finds a street that was saved, and nothing for a city without a list", async () => {
  await saveStreets("seattle", [["Old Street", "Seattle", 47.6, -122.3, 1]]);
  await saveStreets("seattle", [["Pine Street", "Seattle", 47.6, -122.3, 4]]);
  const index = await streetsOf("seattle");
  expect(findStreets(index!, "pine")[0].street).toEqual({ name: "Pine Street", district: "Seattle", lat: 47.6, lon: -122.3, size: 4 });
  expect(findStreets(index!, "old")).toEqual([]);
  expect(await streetsOf("boston")).toBeNull();
});

it("tells named owners from private and unknown ones", async () => {
  const [lot, other, home, unknown] = ["75104000AB0001", "75104000AB0002", "75104000AB0003", "75104000AB0004"];
  await saveOwners("paris", {
    owners: [{ name: "Ville de Paris", kind: "public_body", lots: [[lot, "1 Rue de Rivoli", 48.85, 2.35], [other, "3 Rue de Rivoli", 48.85, 2.36]] }],
    privateLots: [home, lot],
  });
  expect(await findOwner(communes.paris, lot)).toMatchObject({ kind: "public_body", name: "Ville de Paris" });
  expect(await findOwner(communes.paris, home)).toEqual({ kind: "private", lotId: home });
  expect(await findOwner(communes.paris, unknown)).toBeNull();
  expect((await findLinkedBuildings(communes.paris, lot))?.buildings.map(({ lotId }) => lotId)).toEqual([other]);
  expect(await findLinkedBuildings(communes.paris, home)).toBeNull();
});

it("finds lobbying about an address in a row of house numbers", async () => {
  const entry = { client: "Example Homes", firm: "Firm", years: [2026], topics: [], sites: ["2400-2440 Dundas Street West"], offices: [] };
  await saveLobbying("toronto", [entry]);
  expect(await findLobbying("2410 Dundas St W")).toMatchObject([{ client: "Example Homes" }]);
  expect(await findLobbying("2411 Dundas Street West")).toEqual([]);
});
