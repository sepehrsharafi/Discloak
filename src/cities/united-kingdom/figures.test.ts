import { expect, test } from "vitest";
import { agreedFloors, agreedHomes, floorsInText, homesInText, plausibleFigures, workspaceInText } from "./figures";

test.each([
  ["erection of a five storey building", 5],
  ["erection of a part 4, part 5 and part 6 storey building", 6],
  ["three buildings of 39, 24 and 17 storeys in height", 39],
  ["Demolition of a two storey house and erection of a 3 storey block", 3],
  ["erection of a building with a two storey rear extension", undefined],
  ["Erection of six, two storey houses", 2],
  ["erection of a 2.5 storey house", 2],
  ["erection of a tower of ground plus 55 storeys", undefined],
  ["construction of two additional storeys", undefined],
])("floors in: %s", (text, floors) => {
  expect(floorsInText(text)).toBe(floors);
});

test.each([
  ["erection of a building comprising 59 residential dwellings", 59],
  ["construction of nine self contained flats", 9],
  ["provide up to 1,358 homes", 1358],
  ["erection of a two storey detached dwelling with parking", 1],
  ["erection of 4 x 2 bed and 2 x 3 bed flats", 6],
  ["provide 9 residential units (5 x 1 bed and 4 x 2 bed)", 9],
  ["convert existing commercial space into 20no one bed flats and 3no two bed flats", 23],
  ["provide 30 apartments and 8 dwellinghouses", 38],
  ["erection of two storey dwellings", undefined],
  ["erection of a 4 bedroom house", 1],
  ["New dwelling adjoined to no 39", 1],
  ["demolish existing garage and construct a new 2 bedroom, 4 person detached house", 1],
  ["Erection of 5 bed detached house and associated works", 1],
  ["Construction of a rear extension to the house", undefined],
  ["Erection of a replacement public house", undefined],
  ["Proposal to build Sanctuary House, a new community facility", undefined],
  ["construction of a new 3-bedroom end of terrace house", 1],
  ["a building comprising 3no flats and 4no 2b3p terraced dwelling houses", 7],
  ["to create 210 cluster flat bedspaces", undefined],
  ["erection of 6 flats and conversion of the house into 3 flats", undefined],
])("homes in: %s", (text, homes) => {
  expect(homesInText(text)).toBe(homes);
});

test("form and text have to agree", () => {
  expect(agreedFloors(4, 3)).toBe(4);
  expect(agreedFloors(48, 13)).toBeUndefined();
  expect(agreedFloors(0, 7)).toBe(7);
  expect(agreedHomes(274, 137)).toBe(137);
  expect(agreedHomes(45, 450)).toBeUndefined();
  expect(agreedHomes(12, undefined)).toBe(12);
});

test("a tower with one home is not believed", () => {
  expect(plausibleFigures(69, 1, 69)).toEqual({ floors: 69, homes: undefined });
  expect(plausibleFigures(52, 55, undefined)).toEqual({ floors: undefined, homes: undefined });
  expect(plausibleFigures(6, 5, 6)).toEqual({ floors: 6, homes: 5 });
});

test("floor space in the text", () => {
  expect(workspaceInText("up to 2,828sqm of commercial floorspace")).toBe(2828);
  expect(workspaceInText("190 sqm of Use Class E")).toBe(190);
  expect(workspaceInText("a 100m2 ground floor unit")).toBe(100);
  expect(workspaceInText("12 flats of 3 bedrooms")).toBeUndefined();
});
