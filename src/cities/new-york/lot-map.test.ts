import { expect, test } from "vitest";
import { commonAddress, type Door, realBuilding } from "./lot-map";

const doors = (...lines: string[]): Door[] =>
  lines.map((line) => ({ houseNumber: line.split(" ")[0], street: line.slice(line.indexOf(" ") + 1), isPlaceName: false }));
const tower = (address?: string) => ({ address, buildings: 1 });

test("the door people use wins over the lowest number of the block front", () => {
  expect(commonAddress(tower("338 5 AVENUE"), doors("1 W  33 ST", "350A 5 AVE", "350 5 AVE"))).toBe("350 5th Avenue");
  expect(commonAddress(tower("EAST 42 STREET"), doors("200 PARK AVE"))).toBe("200 Park Avenue");
});

test("a place name is the address of its building", () => {
  const [avenue, park] = doors("1111 AVE OF THE AMERICAS", "1 BRYANT PARK");
  expect(commonAddress(tower("1111 AVENUE OF THE AMERICAS"), [avenue, { ...park, isPlaceName: true }])).toBe("1 Bryant Park");
});

test("a recorded address that is right stays", () => {
  expect(commonAddress(tower("601 LEXINGTON AVENUE"), doors("619 LEXINGTON AVE", "601 LEXINGTON AVE"))).toBe("601 Lexington Avenue");
  expect(commonAddress(tower("510 WYONA STREET"), doors("510B WYONA ST"))).toBe("510 Wyona Street");
  expect(commonAddress(tower("58-45 58 PLACE"), doors("58-15 58 PL"))).toBe("58-45 58th Place");
  expect(commonAddress(tower("441 7 AVENUE"), doors("151 W  34 ST"))).toBe("441 7th Avenue");
  expect(commonAddress(tower("321 EAST 61ST STREET"), [])).toBe("321 East 61st Street");
});

test("on a lot with many buildings, the one that was clicked counts", () => {
  expect(commonAddress({ address: "240 1 AVENUE", buildings: 39 }, doors("447 E  14 ST"))).toBe("447 East 14th Street");
});

test("from the street, the closest door counts", () => {
  expect(commonAddress(tower("489 STATE STREET"), doors("485 STATE ST", "84 FLATBUSH AVE"), "84 FLATBUSH AVENUE")).toBe("84 Flatbush Avenue");
});

test("without a number anywhere there is no address", () => {
  expect(commonAddress(tower("WEST FORDHAM ROAD"), [])).toBeNull();
  expect(commonAddress(tower(), [])).toBeNull();
});

test("numbers that lots without a building share are ignored", () => {
  expect(realBuilding("2000000")).toBeNull();
  expect(realBuilding(1015862)).toBe(1015862);
  expect(realBuilding(undefined)).toBeNull();
});
