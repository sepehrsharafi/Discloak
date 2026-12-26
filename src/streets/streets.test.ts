import { describe, expect, it, test } from "vitest";
import { collectStreets } from "./collect-streets";
import { createStreetIndex, findStreets } from "./street-index";
import { readTyped, streetWords } from "./street-words";
import { typingMistakes } from "./typing-mistakes";

const street = (name: string, district = "Brooklyn", size = 5) => ({ name, district, lat: 40.7, lon: -74, size });
const index = createStreetIndex([
  street("Schermerhorn Street"), street("East 63rd Street", "Manhattan"), street("63rd Road", "Queens"),
  street("Pine Street"), street("East Pine Street"), street("Pinehurst Avenue"),
  street("Grand Street"), street("Grand Avenue", "Queens", 9),
  street("Park Avenue", "Manhattan", 90), street("Park Avenue South", "Manhattan"),
  street("Castle Boulevard"), street("Castle Road"), street("Rue des Martyrs", "9e arrondissement"),
  street("North Street"), street("Avenue Road"), street("Broadway", "Manhattan", 200), street("Broadway", "Queens", 80),
]);
const best = (typed: string) => findStreets(index, typed)[0]?.street.name;

test("one spelling for every way to write a street", () => {
  expect(streetWords("W. 72nd Street")).toEqual(streetWords("west 72 st"));
  expect(streetWords("Queen's Pkwy")).toEqual(["queens", "pkwy"]);
  expect(streetWords("Rue de l’Hôpital")).toEqual(["rue", "de", "l", "hopital"]);
});

describe("what someone typed", () => {
  it("tells houses from streets with a number", () => {
    expect(readTyped("103 Schermerhorn")).toEqual([{ number: "103", street: "Schermerhorn" }]);
    expect(readTyped("34-19 72nd street")).toEqual([{ number: "34-19", street: "72nd street" }]);
    expect(readTyped("72nd street")).toEqual([{ street: "72nd street" }]);
    expect(readTyped("12 bis rue de Rivoli")).toEqual([{ number: "12 BIS", street: "rue de Rivoli" }]);
    expect(readTyped("100 Avenue Road")).toEqual([{ street: "100 Avenue Road" }, { number: "100", street: "Avenue Road" }]);
  });

  it("finds the number behind the street, and the house behind the apartment", () => {
    expect(readTyped("schermerhorn street 103")[0]).toEqual({ number: "103", street: "schermerhorn street" });
    expect(readTyped("Flat 2, 45 Amhurst Road")).toEqual([{ number: "45", street: "Amhurst Road" }]);
    expect(readTyped("5/12 Smith Street")).toEqual([{ number: "12", street: "Smith Street" }]);
    expect(readTyped("unit 5/12-14 Smith Street")).toEqual([{ number: "12-14", street: "Smith Street" }]);
  });
});

test("letters that swapped places are one mistake", () => {
  expect(typingMistakes("goerge", "george", 2)).toBe(1);
  expect(typingMistakes("markt", "market", 1)).toBe(1);
  expect(typingMistakes("oak", "elm", 2)).toBe(Infinity);
});

describe("finding a street", () => {
  it("forgives typing mistakes", () => {
    for (const typed of ["schremerhorn street", "shermerhorn", "schermerhon st", "schermer"]) expect(best(typed)).toBe("Schermerhorn Street");
    expect(best("rue des martirs")).toBe("Rue des Martyrs");
    expect(best("grand aveune")).toBe("Grand Avenue");
    expect(best("xylophone")).toBeUndefined();
  });

  it("puts what was typed exactly before what is only similar", () => {
    expect(best("pine st")).toBe("Pine Street");
    expect(best("e pine st")).toBe("East Pine Street");
    expect(best("grand st")).toBe("Grand Street");
    expect(best("park ave s")).toBe("Park Avenue South");
    expect(best("e 63")).toBe("East 63rd Street");
    expect(best("north st")).toBe("North Street");
  });

  it("understands a kind of street before it is finished", () => {
    expect(best("castle boul")).toBe("Castle Boulevard");
    expect(best("castle roa")).toBe("Castle Road");
  });

  it("ignores a town, a postcode or an apartment behind it", () => {
    expect(best("grand st apt 12")).toBe("Grand Street");
    expect(best("schermerhorn street brooklyn ny 11201")).toBe("Schermerhorn Street");
  });

  it("knows whether a name was typed to its end, and offers the longest first", () => {
    expect(findStreets(index, "schermer")[0].complete).toBe(false);
    expect(findStreets(index, "schremerhorn")[0].complete).toBe(true);
    expect(findStreets(index, "broadway").map(({ street }) => street.district)).toEqual(["Manhattan", "Queens"]);
  });
});

test("pieces of a map become streets, and one name can be several", () => {
  const piece = (name: string, lat: number) => ({ name, lat, lon: 0 });
  const pieces = [piece("High Street", 51.5), piece("High Street", 51.501), piece("High Street", 51.502), piece("High Street", 51.6), piece("Low Street", 51.5)];
  const streets = collectStreets(pieces, ({ lat }) => (lat > 51.55 ? "Enfield" : "Camden"));
  expect(streets).toEqual([
    { name: "High Street", district: "Camden", lat: 51.501, lon: 0, size: 3 },
    { name: "High Street", district: "Enfield", lat: 51.6, lon: 0, size: 1 },
    { name: "Low Street", district: "Camden", lat: 51.5, lon: 0, size: 1 },
  ]);
});
