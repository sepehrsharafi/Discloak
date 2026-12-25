import { expect, it } from "vitest";
import { isLonePerson, isPerson, officeName, readableName, shortList, topicsIn } from "./lobbying";

it("counts every doubtful name as a person", () => {
  for (const name of ["Young S Kim", "MARK GOODMAN", "GASSMAN, DAVID", "ADRIAN AND AMY MARCHIS", "Abe & Keyvan Moradian", "Gary Karrass Trust"]) {
    expect(isPerson(name)).toBe(true);
  }
  for (const name of ["Kaiser Permanente", "TOLL BROTHERS", "CREED LA", "4920 N. SHERIDAN LLC", "UNITE HERE Local 11", "LOOP CAPITAL MARKETS"]) {
    expect(isPerson(name)).toBe(false);
  }
});

it("knows law firms that go by surnames, but not a lobbyist who works alone", () => {
  for (const firm of ["Englander Knabe and Allen", "Holland & Knight", "ACOSTA EZGUR"]) expect(isLonePerson(firm)).toBe(false);
  for (const firm of ["MICHAEL ALVAREZ", "Matthew A Goulet"]) expect(isLonePerson(firm)).toBe(true);
});

it("turns offices and names around", () => {
  expect(officeName("Planning, City")).toBe("City Planning");
  expect(officeName("Mayor, Office of")).toBe("Mayor's Office");
  expect(officeName("City Attorney, Office of")).toBe("Office of the City Attorney");
  expect(officeName("Water & Power (DWP)")).toBe("Water & Power");
  expect(readableName("STERLING BAY, LLC AND ITS AFFILIATES")).toBe("Sterling Bay, LLC");
  expect(readableName("DLA PIPER LLP (US)")).toBe("DLA Piper LLP");
});

it("says in plain words what it was about", () => {
  expect(topicsIn(["ENTITLEMENTS RELATED TO LAND DEVELOPMENT"])).toBe("land use");
  expect(topicsIn(["Mixed Use Project"])).toBe("real estate");
  expect(topicsIn(["Fox Future"])).toBe("city decisions");
});

it("shortens long lists, and says so", () => {
  const sites = Array.from({ length: 14 }, (_, index) => `${index + 1} Main St`);
  expect(shortList([...sites, "1 MAIN ST."])).toHaveLength(11);
  expect(shortList(sites).at(-1)).toBe("and 4 more");
});
