import { expect, test } from "vitest";
import { addressFromParts, matchTyped, nameWords, tidyAddress } from "./addresses";
import { districtName } from "./districts";

test.each([
  [" 2603  rue Rushbrooke", "2603 rue Rushbrooke"],
  ["1685  avenue de l' Église", "1685 avenue de l'Église"],
  ["4184  avenue d' Oxford", "4184 avenue d'Oxford"],
  ["4521 A  rue Fabre", "4521A rue Fabre"],
  ["  47  4e Sud Avenue", "47 4e Avenue Sud"],
])("%s", (line, address) => expect(tidyAddress(line)).toBe(address));

test.each([
  [{ GENERIQUE: "rue", LIEN: null, SPECIFIQUE: "Sainte-Catherine", ORIENTATION: "E" }, "12 rue Sainte-Catherine Est"],
  [{ GENERIQUE: "avenue", LIEN: "de l'", SPECIFIQUE: "Église", ORIENTATION: "X" }, "12 avenue de l'Église"],
  [{ GENERIQUE: "avenue", LIEN: null, SPECIFIQUE: "8e", ORIENTATION: "X" }, "12 8e Avenue"],
])("%o", (parts, address) => expect(addressFromParts({ ADDR_DE: "12", ...parts }, 12)).toBe(address));

test("accents, short forms and street types do not matter", () => {
  expect(nameWords("chemin de la Côte-des-Neiges")).toEqual(["COTE", "NEIGES"]);
  expect(nameWords("ste-catherine")).toEqual(["SAINTE", "CATHERINE"]);
  expect(nameWords("st-denis")).toEqual(["SAINT", "DENIS"]);
  expect(nameWords("peel st")).toEqual(["PEEL"]);
});

test("a typed address finds its street", () => {
  expect(matchTyped("100 rue Sherbrooke Ouest", "sherbrooke o")).toBeGreaterThan(0);
  expect(matchTyped("100 rue Sherbrooke Est", "sherbrooke west")).toBe(0);
  expect(matchTyped("4500 rue Denis-Papin", "st-denis")).toBe(0);
  expect(matchTyped("5000 chemin de la Côte-des-Neiges", "cote des nei")).toBeGreaterThan(0);
  expect(matchTyped("12 8e Avenue", "8e avenue")).toBeGreaterThan(matchTyped("12 8e Rue", "8e avenue"));
});

test("arrondissements get one spelling, other towns none", () => {
  expect(districtName("Rosemont - La Petite-Patrie")).toBe("Rosemont–La Petite-Patrie");
  expect(districtName("Rosemont-La Petite-Patrie")).toBe("Rosemont–La Petite-Patrie");
  expect(districtName("Westmount")).toBeUndefined();
});
