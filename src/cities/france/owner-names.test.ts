import { describe, expect, test } from "vitest";
import { classifyRight, displayName, isPrivatelyOwned, ownerOf, type Right } from "./owner-names";

const right = (name: string, form: string, number = "123456789", kind = "P - Propriétaire"): Right => ({ right: kind, number, form, name });

describe("people are never named", () => {
  test.each([
    ["DURAND JEAN", "1000"],
    ["INDIVISION DUPONT MARTIN", "2110"],
    ["INDIVISION DUPONT MARTIN", "9900"],
    ["SCI M ET MME DUPONT", "6540"],
    ["M DUPONT", "6540"],
    ["SCI DUPONT ET CONSORTS", "6540"],
    ["SUCCESSION DUPONT", "6599"],
    ["DE MME DUPONT", "6540"],
    ["SYND COPR 6 RUE D'ALGER PARIS 1", "9110"],
    ["COPROPRIETAIRES DU 19 RUE CAUCHY", "9900"],
    ["SYND COPRO 162 RUE SAINT MAUR 75011", "7490"],
    ["INDIVISAIRES DE LA PARCELLE B 32", "9900"],
    ["DUPONT", ""],
  ])("%s", (name, form) => expect(classifyRight(right(name, form))).toBe("private"));

  test("a company that is not in the company register might be a person", () => {
    expect(classifyRight(right("ALFRED DUPONT", "6599", "U33983084"))).toBe("private");
  });

  test("a contact behind a company is cut off", () => {
    expect(displayName(right("DU 23 TOMBE ISSOIRE C O M DUPONT", "6540"))).toBe("SCI du 23 Tombe Issoire");
  });
});

test.each([
  ["VILLE DE PARIS", "7229", "Ville de Paris"],
  ["ETAT PAR DIRECTION DE L IMMOBILIER DE L ETAT", "7113", "État, Direction de l'Immobilier de l'État"],
  ["ETS PUB FONCIER P A C A", "4110", "Ets Pub Foncier P A C A"],
])("%s is a public body", (name, form, shown) => {
  expect(classifyRight(right(name, form, "U22338409"))).toBe("public_body");
  expect(displayName(right(name, form))).toBe(shown);
});

test.each([
  ["PIETRI", "6540", "SCI Pietri"],
  ["SCI DU 11 RUE DU CYGNE", "6599", "SCI du 11 Rue du Cygne"],
  ["DU 22 RUE GENTIL", "6540", "SCI du 22 Rue Gentil"],
  ["L K J", "6540", "SCI L K J"],
  ["SCI M T N", "6540", "SCI M T N"],
  ["ICF LA SABLIERE SA D'HLM", "5646", "ICF la Sabliere"],
  ["SEQENS SOCIETE ANONYME D'HABITATIONS A LOYER MODERE", "5546", "Seqens"],
  ["L HABITAT SOCIAL FRANCAIS", "5546", "L'Habitat Social Français"],
  ["IMMOBILIERE 3F", "5599", "Immobilière 3F"],
  ["VASTINT FRANCE SAS", "5710", "Vastint France SAS"],
])("%s is a company, shown as a company", (name, form, shown) => {
  expect(classifyRight(right(name, form))).toBe("company");
  expect(displayName(right(name, form))).toBe(shown);
});

describe("who owns a parcel", () => {
  test("a manager or a tenant is not the owner", () => {
    expect(ownerOf([right("FONCIA PARIS", "5710", "111111111", "S - Syndic de copropriété")])).toBeNull();
    expect(ownerOf([right("RIVP", "5599", "111111111", "E - Emphytéote")])).toBeNull();
  });

  test("the owner goes before the others", () => {
    const rights = [right("PARIS HABITAT", "4140", "111111111", "E - Emphytéote"), right("VILLE DE PARIS", "7229")];
    expect(ownerOf(rights)?.name).toBe("VILLE DE PARIS");
  });

  test("a shared building stays private, also next to a company", () => {
    expect(ownerOf([right("SCI REAUMUR", "6540"), right("SYND COPR 6 RUE D'ALGER", "9110")])).toBeNull();
  });

  test("private means that the list knows of an owner who may not be named", () => {
    expect(isPrivatelyOwned([right("DURAND JEAN", "1000")])).toBe(true);
    expect(isPrivatelyOwned([right("FONCIA PARIS", "5710", "111111111", "S - Syndic de copropriété")])).toBe(true);
    expect(isPrivatelyOwned([right("VILLE DE PARIS", "7229")])).toBe(false);
    // Somebody else owns the land, but the list does not say who.
    expect(isPrivatelyOwned([right("SNCF", "5599", "111111111", "G - Gérant, mandataire, gestionnaire")])).toBe(false);
  });
});

test.each(["MARIE LAURENT", "JEAN DEHON", "EMILE KELLER"])("%s reads like a person, so it stays private", (name) => {
  expect(classifyRight({ number: "123456789", form: "9220", name })).toBe("private");
});

test("a company named after somebody is still a company when its legal form shows", () => {
  expect(classifyRight({ number: "123456789", form: "6540", name: "JEAN DEHON" })).toBe("company");
  expect(classifyRight({ number: "123456789", form: "9220", name: "FONDATION MARIE LAURENT" })).toBe("company");
});
