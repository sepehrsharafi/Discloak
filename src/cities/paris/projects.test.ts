import { describe, expect, test } from "vitest";
import type { Permit } from "../france/sitadel";
import { areasOf, floorsOf, homesOf, kindFromText, plainText } from "./descriptions";
import { combinedStage, decisionDay, groupFilings, isOngoing, projectSourceUrl, splitNumber, stageOfFiling, type Filing } from "./projects";

const now = Date.parse("2026-12-24");
const kind = (type: "PC" | "PD" | "DP", text: string) => kindFromText(type, plainText(text));

describe("new buildings", () => {
  test.each([
    "Construction d\u0092un bâtiment à R+6 sur 1 niveau(x) de sous-sol à destination d'habitation\r\nSurface créée: 749.0 m².",
    "Démolition totale d'un entrepôt, construction d'un immeuble R+2 à destination de bureau. Surface créée : 464 m²",
    "la construction de deux bâtiments d'habitation à R+2 (surface de plancher créée: 230.0 m²)",
    "Construction d’un bâtiment à R+8 sur 1 niveau(x) de sous-sol à destination de bureaux",
  ])("%s", (text) => expect(kind("PC", text)).toBe("new_building"));

  test.each([
    "Construction d’un bâtiment à R+0 à destination de bureaux Surface créée: 49.0 m².",
    "la construction saisonnière d'un bâtiment à R+0 (surface de plancher créée: 145.0 m²)",
    "Demande de permis précaire pour la construction d'un bâtiment modulaire Surface créée: 255.0 m².",
    "Installation d'un chapiteau, construction d'un bâtiment à R+0 Surface créée: 2000.0 m².",
    "Extension d'une construction à R+1 Surface créée: 45.47 m².",
    "Modification d'aspect extérieur d'une construction existante à R+5",
  ])("not: %s", (text) => expect(kind("PC", text)).toBeNull());
});

describe("conversions", () => {
  test("a big change of use, with or without a permit", () => {
    const text = "Changement de destination de bureaux en Hôtel (surface changeant de destination: 3554.0 m²).";
    expect(kind("PC", text)).toBe("conversion");
    expect(kind("DP", text)).toBe("conversion");
  });

  test("a shop that becomes a restaurant is too small", () => {
    expect(kind("PC", "Changement de destination d'une construction à R+0 Surface changeant de destination: 73.0 m².")).toBeNull();
  });

  test("new floors on top are not a new building", () => {
    const text = "Surélévation, Création de niveaux supplémentaires d'une construction à R+4 Surface créée: 706.0 m².";
    expect(kind("PC", text)).toBe("conversion");
  });
});

describe("demolitions", () => {
  test.each(["Démolition totale de Bâtiment", "démolition d'un bâtiment à usage d'habitation du R-1 au R+6"])("%s", (text) =>
    expect(kind("PD", text)).toBe("demolition"),
  );
  test.each([
    "Démolition partielle de Plancher", "Démolition d'une souche de cheminée", "la démolition totale du bâtiment annexe sur cour",
    "la démolition de la tour métallique sur le toit de l'immeuble", "la démolition d'un escalier du bâtiment",
    "démolition totale d'un bâtiment, surface démolie : 64 m²",
  ])("not: %s", (text) => expect(kind("PD", text)).toBeNull());
});

test("areas are read with spaces and decimals", () => {
  expect(areasOf(plainText("Surface créée : 53 897 m² / Surface démolie : 52 010,5 m²"))).toEqual({
    created: 53897, changed: 0, demolished: 52010,
  });
});

describe("floors", () => {
  test("the ground floor counts", () => {
    expect(floorsOf(plainText("Construction d'un bâtiment à R+9 sur 2 niveaux de sous-sol"))).toBe(10);
  });
  test("the building that goes is not the building that comes", () => {
    expect(floorsOf(plainText("Démolition d'un bâtiment R+8 et construction d'un bâtiment de R+2"))).toBe(3);
    expect(floorsOf(plainText("Construction d'un bâtiment à R+3 après démolition d'un bâtiment à R+7"))).toBe(4);
  });
  test.each([
    ["Construction d'un bâtiment à R+10 comprenant 34 logements", 11],
    ["Construction de deux immeubles de R+4 à R+10", 11],
    ["Construction d'un bâtiment à R+10+combles", 12],
    ["Construction d'une résidence sociale R+3 + Attique + Combles", 6],
    ["Construction d'un bâtiment d'habitation R+7 + 1 étage en attique", 9],
    ["Construction d'un centre de consultations en R+5+comble technique", 6],
    ["Construction de 6 bâtiments de R+2 à R+7 et réhabilitation de la tour de logements à R+10", 8],
  ])("%s has %i", (text, floors) => expect(floorsOf(plainText(text))).toBe(floors));

  test("an existing building says nothing about new floors", () => {
    expect(floorsOf(plainText("Surélévation d'une construction à R+5"))).toBeUndefined();
  });
});

describe("homes", () => {
  test.each([
    ["Création de 21 logements.", 21],
    ["la construction d'un immeuble de 6 logements à R+3", 6],
    ["en locaux à usage d'hébergement (182 logements créés)", 182],
  ])("%s", (text, homes) => expect(homesOf(plainText(text))).toBe(homes));

  test("no guess when two numbers are given, or when homes disappear", () => {
    expect(homesOf(plainText("création de 12 logements sur rue et création de 8 logements sur cour"))).toBeUndefined();
    expect(homesOf(plainText("nombre de logements démolis : 5"))).toBeUndefined();
  });
});

const filing = (changes: Partial<Filing>): Filing => ({ numero_dossier: "PC 075 119 21 V0049", date_depot: "2026-09-01", ...changes });

describe("stages", () => {
  test.each([
    ["Favorable", "approved_to_build"],
    ["Favorable avec réserve", "approved_to_build"],
    ["Favorable tacite", "approved_to_build"],
    ["None", "proposed"],
    ["Sursis à statuer", "on_hold"],
    ["Défavorable", null],
    ["Annulation", null],
    ["Caduc", null],
    ["Rejet implicite", null],
  ])("%s", (decision, stage) => expect(stageOfFiling(filing({ decision_autorite: decision }), now)).toBe(stage));

  test("a filing nobody decided on for years is forgotten", () => {
    expect(stageOfFiling(filing({ decision_autorite: "None", date_depot: "2023-02-01" }), now)).toBeNull();
  });

  test("a decision can only be postponed for two years", () => {
    const postponed = filing({ decision_autorite: "Sursis à statuer", date_depot: "2022-11-01" });
    expect(stageOfFiling(postponed, now)).toBeNull();
  });

  test("an old approval lapses, whether the register knows it or not", () => {
    const approved = { annee_decision: "2018", mois_decision: "Octobre", jour_decision: "5", decision_autorite: "Favorable" };
    expect(combinedStage(filing(approved), undefined, now)).toBeNull();
    expect(combinedStage(filing({ ...approved, annee_decision: "2024" }), undefined, now)).toBe("approved_to_build");
    const known = { id: "PC07511921V0049", status: "2", permittedOn: "2018-10-05" } as Permit;
    expect(combinedStage(filing(approved), known, now)).toBeNull();
  });

  test("the register knows what is finished, the city what is withdrawn", () => {
    const finished = { id: "PC07511921V0049", status: "6", finishedOn: "2026-10-01" } as Permit;
    expect(combinedStage(filing({ decision_autorite: "Favorable" }), finished, now)).toBe("finished");
    expect(combinedStage(filing({ decision_autorite: "Annulation" }), finished, now)).toBeNull();
  });
});

test("changes and transfers belong to the first filing", () => {
  expect(splitNumber("PC 075 119 21 V0049 M01")).toEqual({ type: "PC", id: "PC07511921V0049", change: "M01" });
  expect(splitNumber("PA 075 119 21 V0049")).toBeNull();
  const groups = groupFilings([filing({}), filing({ numero_dossier: "PC 075 119 21 V0049 T01" })]);
  expect(groups.size).toBe(1);
  expect(groups.get("PC07511921V0049")?.changes).toHaveLength(1);
});

test("an old permit is ongoing while its plans still change", () => {
  const old = filing({ date_depot: "2019-05-01" });
  const change = filing({ numero_dossier: "PC 075 119 21 V0049 M02", date_depot: "2026-02-01", decision_autorite: "Favorable" });
  expect(isOngoing(old, [], now)).toBe(false);
  expect(isOngoing(old, [change], now)).toBe(true);
  expect(isOngoing(old, [{ ...change, decision_autorite: "Défavorable" }], now)).toBe(false);
});

test("the day of a decision is put together from its parts", () => {
  expect(decisionDay(filing({ annee_decision: "2026", mois_decision: "Février", jour_decision: "3" }))).toBe("2026-02-03");
  expect(decisionDay(filing({ annee_decision: "None", mois_decision: "None", jour_decision: "None" }))).toBeUndefined();
  expect(decisionDay(filing({ annee_decision: "1123", mois_decision: "Novembre", jour_decision: "8" }))).toBeUndefined();
});

test("the public link shows the first filing alone, since the description of later ones may name people", () => {
  const url = decodeURIComponent(projectSourceUrl({ id: "PC07511921V0049" })).replaceAll("+", " ");
  expect(url).toContain('#exact(numero_dossier,"PC 075 119 21 V0049")');
  expect(url).not.toContain("description");
});
