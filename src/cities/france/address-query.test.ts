import { describe, expect, test } from "vitest";
import { isWanted, readAddressQuery } from "./address-query";
import { communes } from "./communes";

describe("what was typed", () => {
  const { paris, lyon, marseille } = communes;
  test.each([
    [paris, "10 rue Oberkampf 75011", "10 rue oberkampf", "75111"],
    [paris, "10, rue Oberkampf, 75011 Paris, France", "10 rue oberkampf", "75111"],
    [paris, "3e étage 10 rue oberkampf apt 4", "10 rue oberkampf", undefined],
    [paris, "10 rue oberkampf paris 11ème arrondissement", "10 rue oberkampf", "75111"],
    [lyon, "10 cours lafayette lyon 3", "10 cours lafayette", "69383"],
    [lyon, "10 cours lafayette 3e", "10 cours lafayette", "69383"],
    [lyon, "10 rue du bat d'argent", "10 rue du bat d'argent", undefined],
    [marseille, "50 rue de rome marseille 6e", "50 rue de rome", "13206"],
    [marseille, "20 rue de Lyon Marseille", "20 rue de lyon", undefined],
    [paris, "20 rue de Paris", "20 rue de paris", undefined],
    [paris, "5 rue du 8 mai 1945", "5 rue du 8 mai 1945", undefined],
  ])("%o: %s", (commune, query, text, district) => {
    expect(readAddressQuery(commune, query)).toEqual({ text, district });
  });

  test("a postcode of another town", () => {
    expect(readAddressQuery(lyon, "10 cours Emile Zola 69100")).toBeNull();
  });
});

describe("the address that was meant", () => {
  test.each([
    ["10 bd hausmann", "10 Boulevard Haussmann"],
    ["12 rue st honore", "12 Rue du Faubourg Saint-Honoré"],
    ["25 rue du dr roux", "25 Rue du Docteur Roux"],
    ["124 avenue jean ja", "124 Avenue Jean Jaurès"],
    ["15bis rue de la roquette", "15 bis Rue de la Roquette"],
    ["100 canebiere", "100 La Canebière"],
    ["5 rue du 8 mai 1945", "5 Rue du 8 Mai 1945"],
    ["10 rue oberkampf 750", "10 Rue Oberkampf"],
    ["12 rivoli", "12 Rue de Rivoli"],
  ])("%s is %s", (typed, address) => expect(isWanted(typed, address)).toBe(true));

  test.each([
    ["10 cours emile zola villeurbanne", "10 Rue Emile Zola"],
    ["10 rue emile zola villeurbanne", "10 Rue Emile Zola"],
    ["1 rue de la paix boulogne", "1 Rue de la Paix"],
    ["5 rue de la republique aix", "5 Rue de la Republique"],
    ["15 rue jean sarrazin", "15 Rue Gabriel Sarrazin"],
    ["12 rue de rivoli", "14 Rue de Rivoli"],
    ["20 rue de paris", "20 Rue de Lyon"],
  ])("%s is not %s", (typed, address) => expect(isWanted(typed, address)).toBe(false));
});
