import { describe, expect, it } from "vitest";
import { cities } from "@/cities";
import { browseHref, readBrowsedCity, readDrawnArea, readView, viewHref } from "./view-state";

const [city] = cities;
const read = (href: string) => readView(new URLSearchParams(href.split("?")[1]));

describe("the address of a view", () => {
  it("keeps a spot whose address is not known yet", () => {
    const clicked = { label: "", district: "", lat: 40.7587, lon: -73.9787 };
    expect(read(viewHref({ city, place: clicked }))?.place).toMatchObject(clicked);
  });

  it("keeps what is open, and the lights only along with it", () => {
    const place = { label: "350 Park Avenue", district: "Manhattan", lat: 40.758307, lon: -73.973729 };
    expect(read(viewHref({ city, place, owner: true, lights: true }))).toMatchObject({ owner: true, lights: true });
    expect(read(viewHref({ city, place, project: "a" }))).toMatchObject({ project: "a", owner: false });
    expect(read(viewHref({ city, place, lights: true }))).toMatchObject({ lights: false });
  });

  it("keeps a drawn area, but not a broken one", () => {
    const place = { label: "350 Park Avenue", district: "Manhattan", lat: 40.758307, lon: -73.973729 };
    const area = "40.75000,-73.98000_40.76000,-73.98000_40.76000,-73.97000";
    expect(read(viewHref({ city, place, area }))?.area).toBe(area);
    expect(read(viewHref({ city, place, area: "40.75,-73.98" }))?.area).toBeUndefined();
  });

  it("can be a whole city, until there is an address", () => {
    const place = { label: "350 Park Avenue", district: "Manhattan", lat: 40.758307, lon: -73.973729 };
    const browsed = (href: string) => readBrowsedCity(new URLSearchParams(href.split("?")[1]));
    expect(browsed(browseHref(city))).toBe(city);
    expect(browsed(viewHref({ city, place }))).toBeNull();
    expect(browsed("/map")).toBeNull();
    expect(browsed("/map?city=atlantis")).toBeNull();
  });

  it("keeps an area that was drawn without an address", () => {
    const area = "40.75000,-73.98000_40.76000,-73.98000_40.76000,-73.97000";
    const params = (drawn: string) => new URLSearchParams(browseHref(city, drawn).split("?")[1]);
    expect(readBrowsedCity(params(area))).toBe(city);
    expect(readDrawnArea(params(area))).toBe(area);
    expect(readDrawnArea(params("40.75,-73.98"))).toBeUndefined();
  });

  it("is nothing without a location", () => {
    expect(read("/map?q=350+Park+Avenue")).toBeNull();
    expect(read("/map?q=350+Park+Avenue&at=")).toBeNull();
  });
});
