import { expect, test } from "vitest";
import { AddressBook, labelOf, type Address } from "./addresses";
import { addressLine, firstStreet, isNamedStreet, parseHouseNumber, streetKey, tidyStreet } from "./streets";

test.each([
  ["AV DU GAL LECLERC", "Avenue du Général Leclerc"],
  ["RUE ST JEAN DU DESERT", "Rue Saint-Jean du Désert"],
  ["BD NATIONAL", "Boulevard National"],
  ["RUE DE L'ECOLE DE MEDECINE", "Rue de l'École de Médecine"],
])("%s is the same street as %s", (short, full) => expect(streetKey(short)).toBe(streetKey(full)));

test.each([
  ["Rue paradis", "Rue Paradis"],
  ["Boulevard de la liberté", "Boulevard de la Liberté"],
  ["Rue d'aubagne", "Rue d'Aubagne"],
  ["Rue de l'évêché", "Rue de l'Évêché"],
  ["Rue de Rivoli", "Rue de Rivoli"],
  ["Rue de Sambre-et-Meuse", "Rue de Sambre-et-Meuse"],
  ["Rue saint-germain-des-prés", "Rue Saint-Germain-des-Prés"],
  ["Rue sylvabelle j.boudouresques", "Rue Sylvabelle J.Boudouresques"],
  ["Allée docteur camille juge (ex bizet)", "Allée Docteur Camille Juge"],
  ["Voie Gq/13", "Voie GQ/13"],
])("%s is written %s", (recorded, shown) => expect(tidyStreet(recorded)).toBe(shown));

test.each([
  ["0122", { number: 122, suffix: "" }],
  ["136B", { number: 136, suffix: "bis" }],
  ["74 BI", { number: 74, suffix: "bis" }],
  ["9 TER", { number: 9, suffix: "ter" }],
  ["12 C", { number: 12, suffix: "C" }],
  ["1 A 7", { number: 1, suffix: "" }],
  ["12-14", { number: 12, suffix: "" }],
  ["12 ET 14", { number: 12, suffix: "" }],
])("house number %s", (text, parsed) => expect(parseHouseNumber(text)).toEqual(parsed));

test("a description is not the name of a street", () => {
  expect(isNamedStreet("Voie sans nom michelet bd")).toBe(false);
  expect(isNamedStreet("Voie hameau du lardiet")).toBe(true);
});

test("a lot or a building name is not a house number", () => {
  expect(parseHouseNumber("LOT 4")).toBeNull();
  expect(parseHouseNumber("")).toBeNull();
});

test("the suffix stands apart from the number", () => {
  expect(addressLine({ number: 136, suffix: "bis" }, "Rue de Grenelle")).toBe("136 bis Rue de Grenelle");
  expect(addressLine({ number: 72, suffix: "P" }, "Avenue Denfert-Rochereau")).toBe("72 Avenue Denfert-Rochereau");
});

const house = (number: number, street: string): Address => ({
  number, suffix: "", street, district: "75101", lat: 48.86, lon: 2.34 + number / 10_000,
});
const book = new AddressBook([
  house(9, "Rue de la Grande Truanderie"),
  house(12, "Rue de Poitiers"),
  house(4, "Rue François Scaramelli"),
  house(12, "Rue de Rivoli"),
  house(12, "Boulevard de Rivoli"),
]);

test("finds streets that were cut short or lost their first word", () => {
  expect(labelOf(book.find("75101", "9", "RUE DE LA GRANDE TRUANDERI")!)).toBe("9 Rue de la Grande Truanderie");
  expect(labelOf(book.find("75101", "12", "DE POITIERS")!)).toBe("12 Rue de Poitiers");
  expect(labelOf(book.find("75101", "4", "RUE SCARAMELLI")!)).toBe("4 Rue François Scaramelli");
});

test("does not guess between two streets", () => {
  expect(book.find("75101", "12", "RIVOLI")).toBeNull();
});

test("a missing number is placed next door, but not far away", () => {
  expect(labelOf(book.find("75101", "10", "RUE DE RIVOLI")!)).toBe("10 Rue de Rivoli");
  expect(book.find("75101", "40", "RUE DE RIVOLI")).toBeNull();
});

test.each([
  ["AVENUE BEN GOURION / RUE D", "AVENUE BEN GOURION"],
  ["TSE DE LA MAURELLE-177 CH", "TSE DE LA MAURELLE"],
  ["CH DE PALAMA LOTISSEME", "CH DE PALAMA"],
  ["RUE SAINT-HONORE", "RUE SAINT-HONORE"],
])("the street in %s", (text, street) => expect(firstStreet(text)).toBe(street));
