import { expect, it } from "vitest";
import type { ListedProject, Place } from "@/cities/types";
import { projectsHere } from "./projects-here";

const at = { lat: 42.35, lon: -71.07 };
const project = (id: string, address: string, more: Partial<ListedProject> = {}): ListedProject => ({
  id, address, city: "boston", kind: "new_building", stage: "proposed", district: "Boston", sourceUrl: "", ...at, ...more,
});
const here = (place: Partial<Place> & { label: string }, projects: ListedProject[]) =>
  projectsHere({ district: "Boston", ...at, ...place }, projects).map(({ id }) => id);

it("finds a project by its lot or by its address, however that is written", () => {
  const projects = [project("lot", "80 Flatbush Avenue", { lotId: "7" }), project("address", "200 Beacon St"), project("other", "202 Beacon Street")];
  expect(here({ label: "200 Beacon Street", lotId: "7" }, projects)).toEqual(["lot", "address"]);
});

it("knows the first number of a row, but not in New York", () => {
  expect(here({ label: "200 Beacon Street" }, [project("row", "200-202 Beacon Street")])).toEqual(["row"]);
  const queens = [project("a", "34-36 72nd Street", { city: "new-york" })];
  expect(here({ label: "34-38 72nd Street" }, queens)).toEqual([]);
  expect(here({ label: "34-36 72nd Street" }, queens)).toEqual(["a"]);
});

it("leaves out the same address in another part of town", () => {
  expect(here({ label: "200 Beacon Street" }, [project("far", "200 Beacon Street", { lat: 42.4 })])).toEqual([]);
});

it("puts what is coming before what goes", () => {
  const projects = [project("down", "1 Main Street", { kind: "demolition" }), project("up", "1 Main Street", { floors: 9 })];
  expect(here({ label: "1 Main Street" }, projects)).toEqual(["up", "down"]);
});
