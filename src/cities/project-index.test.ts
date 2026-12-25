import { describe, expect, it } from "vitest";
import { indexProjects } from "./project-index";
import type { StoredProject } from "./types";

const project = (id: string, more: Partial<StoredProject> = {}): StoredProject => ({
  id, address: "100 London Road", kind: "new_building", stage: "proposed", district: "Merton", lat: 51.4, lon: -0.2, floors: 5, ...more,
});
const pagesOf = (projects: StoredProject[]) =>
  Object.fromEntries(indexProjects(projects).projects.map(({ data, page_slug, is_main }) => [data.id, [page_slug, is_main]]));

describe("the page of a project", () => {
  it("is shared by two filings for one place, and the furthest along speaks for it", () => {
    expect(pagesOf([project("a"), project("b", { lat: 51.4005, stage: "approved_to_build" })])).toEqual({
      a: ["100-london-road-merton", false],
      b: ["100-london-road-merton", true],
    });
  });

  it("is its own for each of two places with the same address, in any order", () => {
    const places = [project("north", { lat: 51.44, stage: "approved_to_build" }), project("south"), project("unknown", { lat: 51.44, floors: undefined })];
    const pages = {
      south: ["100-london-road-merton", true],
      north: ["100-london-road-merton-2", true],
      unknown: ["100-london-road-merton-2", false],
    };
    expect(pagesOf(places)).toEqual(pages);
    expect(pagesOf(places.toReversed())).toEqual(pages);
  });
});

it("counts every new building of an area once, also those without a page", () => {
  const area = ["Mitcham"];
  const { areas } = indexProjects([
    project("a", { area }),
    project("filed again", { area }),
    project("size unknown", { area, address: "2 High Street", floors: undefined }),
    project("done", { area, address: "3 High Street", stage: "finished" }),
    project("torn down", { area, address: "4 High Street", kind: "demolition" }),
  ]);
  expect(areas).toMatchObject([{ slug: "mitcham", buildings: 2 }]);
});
