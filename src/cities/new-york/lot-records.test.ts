import { expect, test } from "vitest";
import { misplaced } from "./lot-records";

const lot = { lat: 40.7063, lon: -73.8045, address: "87-86 153 STREET", squareFeet: 4_000 };
const near = { lat: 40.7065, lon: -73.8047 };
const far = { lat: 40.6945, lon: -73.8421 };

test("a pin close to its lot is right, and so is one without a lot to compare", () => {
  expect(misplaced({ ...near, street: "153 STREET" }, lot)).toBeNull();
  expect(misplaced({ ...far, street: "153 STREET" }, undefined)).toBeNull();
  expect(misplaced({ ...far, street: "153 STREET" }, { address: "87-86 153 STREET" })).toBeNull();
});

test("a pin far from a lot on the same street is wrong", () => {
  expect(misplaced({ ...far, street: "153RD ST" }, lot)).toBe("pin");
});

test("when the lot lies on another street, the lot number is wrong", () => {
  expect(misplaced({ ...far, street: "PARK AVENUE" }, lot)).toBe("lot");
});

test("inside a large park, buildings are far from the middle", () => {
  expect(misplaced({ ...far, street: "PARK AVENUE" }, { ...lot, squareFeet: 74_250_000 })).toBeNull();
});
