import { expect, test } from "vitest";
import { placeOnParcel } from "./places";

const place = (label: string, lotId?: string) => ({ label, lotId, district: "1er arrondissement", lat: 45.7677, lon: 4.8364 });
const nearby = [place("18 Rue Joseph Serlin", "69381000AS0027"), place("1 Place de la Comédie", "69381000AS0019")];

test("a click finds the address on that land, not a closer one next door", () => {
  expect(placeOnParcel(nearby, "69381000AS0019").label).toBe("1 Place de la Comédie");
});

test("the neighbor of a building without an address says nothing about its owner", () => {
  expect(placeOnParcel(nearby.slice(0, 1), "69381000AS0019")).toEqual(place("18 Rue Joseph Serlin"));
});

test("a click on the street takes the closest address", () => {
  expect(placeOnParcel(nearby, undefined)).toEqual(nearby[0]);
});
