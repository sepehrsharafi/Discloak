import { describe, expect, test } from "vitest";
import { readFloors } from "./descriptions";
import { isStillShown, kindOf, mergeRenewals, type PermitRow, projectSourceUrl, toDraft } from "./projects";

const permit = (change: Partial<PermitRow>): PermitRow => ({
  id_permis: "3000000001", date_debut: "2025-01-01", date_emission: "2025-06-01", emplacement: " 12  rue Exemple",
  arrondissement: "Ville-Marie", code_type_base_demande: "CO", description_type_demande: "Construction",
  description_categorie_batiment: "12 Logements +", nature_travaux: "Construire un bâtiment de 6 étages, 40 logements",
  nb_logements: "40", longitude: "-73.56", latitude: "45.51", ...change,
});

describe("what a permit is for", () => {
  test.each(["Construction", "CO- construction", "CO CONSTRUCTION", "Construction bât.principal", "Nouveau bâtiment"])(
    "%s is a new building",
    (description_type_demande) => expect(kindOf(permit({ description_type_demande }))).toBe("new_building"),
  );

  test.each([
    { nature_travaux: "En cour arrière, construire une piscine creusée", nb_logements: "0" },
    { nature_travaux: "CONSTRUCTION D'UNE REMISE DE 5 M X 3 M", nb_logements: "0" },
    { description_categorie_batiment: "Dépendance" },
    { description_type_demande: "Construction dépendance" },
    { description_type_demande: "Piscine résidentielle" },
    { description_type_demande: "Excavation" },
  ])("%o is not", (change) => expect(kindOf(permit(change))).toBeNull());

  test("a hotel with a restaurant is more than an outbuilding", () => {
    const nature_travaux = "Bâtiment de 9 étages pour hôtel de 80 chambres et restaurant accessoire";
    expect(kindOf(permit({ nature_travaux, nb_logements: "0" }))).toBe("new_building");
  });

  test("a demolition takes down a whole building", () => {
    const demolition = (nature_travaux: string, category = "Commercial") =>
      kindOf(permit({ code_type_base_demande: "DE", description_type_demande: "Démolition", nature_travaux, description_categorie_batiment: category }));
    expect(demolition("Démolir le bâtiment commercial et le garage")).toBe("demolition");
    expect(demolition("En cour arrière, démolir le garage")).toBeNull();
    expect(demolition("Démolition partielle du bâtiment")).toBeNull();
    expect(demolition("Démolition d'un bâtiment", "Garage")).toBeNull();
  });

  test("a conversion adds at least three homes", () => {
    const change = (nature_travaux: string, nb_logements: string) =>
      kindOf(permit({ code_type_base_demande: "TR", description_type_demande: "Transformation", nature_travaux, nb_logements }));
    expect(change("Conversion d'une garderie en six logements", "6")).toBe("conversion");
    expect(change("Convertir le commerce en un logement", "1")).toBeNull();
    expect(change("Remplacer 1 porte patio au 2e étage", "4")).toBeNull();
    expect(change("Agrandir la phase A pour construire un bâtiment isolé de 15 étages, 235 logements", "235")).toBe("new_building");
  });
});

test.each([
  ["Bâtiment résidentiel contigu de 6 étages avec un niveau de sous-sol", 6],
  ["CONSTRUIRE UN BÂTIMENT MIXTE DE SIX ÉTAGES COMPORTANT DES COMMERCES", 6],
  ["Construction d'un bâtiment d'un étage", 1],
  ["Au 2e étage, aménager un bureau", undefined],
  ["Construction suite à la démolition du bâtiment de 2 étages", undefined],
  ["Bâtiment avec 3 étages de stationnement", undefined],
])("%s", (text, floors) => expect(readFloors(text)).toBe(floors));

test("a permit becomes a project", () => {
  expect(toDraft(permit({}))).toMatchObject({
    kind: "new_building", stage: "approved_to_build", address: "12 rue Exemple", district: "Ville-Marie", floors: 6, homes: 40,
  });
  expect(toDraft(permit({ emplacement: "99999  rue Exemple" }))).toBeNull();
});

test("a renewed permit is one project, with what the older one knew", () => {
  const [older, renewal] = [
    permit({ date_emission: "2024-01-01", date_debut: "2023-01-01" }),
    permit({ id_permis: "3000000002", nature_travaux: "Renouveler le permis", nb_logements: "0" }),
  ].map((row) => toDraft(row)!);
  expect(mergeRenewals([older, renewal])).toEqual([
    expect.objectContaining({ id: "3000000002", floors: 6, homes: 40, filedOn: "2023-01-01", permittedOn: "2025-06-01" }),
  ]);
});

test("old permits are taken to be finished, large buildings later than small ones", () => {
  const yearsAgo = (years: number) => `${new Date().getUTCFullYear() - years}-01-01`;
  expect(isStillShown({ kind: "new_building", homes: 2, permittedOn: yearsAgo(1) })).toBe(true);
  expect(isStillShown({ kind: "new_building", homes: 2, permittedOn: yearsAgo(5) })).toBe(false);
  expect(isStillShown({ kind: "demolition", permittedOn: yearsAgo(3) })).toBe(false);
  expect(isStillShown({ kind: "new_building", homes: 200, permittedOn: yearsAgo(3) })).toBe(true);
});

test("the public record is a table with only this permit", () => {
  expect(projectSourceUrl({ id: "3000000001" })).toMatch(/^https:\/\/donnees\.montreal\.ca\/dataset\/permis-construction\/.+\?filters=id_permis:3000000001$/);
});
