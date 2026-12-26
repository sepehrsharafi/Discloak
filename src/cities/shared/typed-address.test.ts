import { describe, expect, test } from "vitest";
import { keepsDirection, readTyped, searchTyped } from "./typed-address";

describe("an apartment is not part of the address", () => {
  test.each([
    ["1 yonge st apt 5", "1 yonge st"],
    ["1 Yonge St, Unit 1204, Toronto, ON M5E 1E5", "1 Yonge St"],
    ["1200 rue st-denis app 5", "1200 rue st-denis"],
    ["app. 5, 1200 rue St-Denis", "1200 rue St-Denis"],
    ["1200 rue Saint-Denis, bureau 300", "1200 rue Saint-Denis"],
    ["1200 rue Saint-Denis, unité 3B", "1200 rue Saint-Denis"],
    ["1200 rue Saint-Denis 3e étage", "1200 rue Saint-Denis"],
    ["1200 rue Saint-Denis #5", "1200 rue Saint-Denis"],
    ["800 robson st ste. 200", "800 robson st"],
    ["800 robson st 5th floor", "800 robson st"],
    ["800 robson st unit b", "800 robson st"],
    ["800 robson st suite", "800 robson st"],
    ["#302 - 1410 1 st se", "1410 1 st se"],
    ["unit 5 800 Robson St", "800 Robson St"],
  ])("%s", (typed, address) => expect(readTyped(typed)).toEqual([address]));

  test.each([
    ["5-1200 rue St-Denis", "1200 rue St-Denis"],
    ["5-1200 avenue du Parc", "1200 avenue du Parc"],
    ["1205-800 Robson St", "800 Robson St"],
    ["302-11220 99 avenue", "11220 99 avenue"],
    ["PH2 - 800 Robson St", "800 Robson St"],
    ["B-1200 rue St-Denis", "1200 rue St-Denis"],
    ["5-12 Avenue Road", "12 Avenue Road"],
  ])("the unit can come first: %s", (typed, address) => expect(readTyped(typed)).toEqual([address]));
});

describe("real addresses stay whole", () => {
  test("two numbers can be one site", () => {
    expect(readTyped("12-14 Main Street")).toEqual(["12 Main Street", "14 Main Street"]);
  });

  test.each([
    ["10125 - 108 st nw", "10125 108 st nw"],
    ["25-8th Street", "25 8th Street"],
    ["1200, rue Sainte-Catherine Est, Montréal", "1200 rue Sainte-Catherine Est"],
    ["5 ste-catherine", "5 ste-catherine"],
    ["12 apple st", "12 apple st"],
    ["12 floral pkwy", "12 floral pkwy"],
    ["5 toronto st", "5 toronto st"],
    ["#1 yonge st", "1 yonge st"],
    ["2817 Edmonton Trail NE", "2817 Edmonton Trail NE"],
    ["1 yonge st toronto on", "1 yonge st"],
    ["1200 app", "1200 app"],
  ])("%s", (typed, address) => expect(readTyped(typed)).toEqual([address]));
});

describe("directions", () => {
  test.each([
    ["3393 east 27th avenue", "3393 East 27th Avenue"],
    ["453 12th ave w", "453 West 12th Avenue"],
    ["800 w", "800 Water Street"],
    ["1000 w sherbrooke st", "1000 rue Sherbrooke Ouest"],
    ["1000 sherbrooke o", "1000 rue Sherbrooke Ouest"],
    ["793 o", "793 O'Connor Drive"],
    ["1212 17 ave s", "1212 17 Avenue SW"],
    ["1212 17 ave south west", "1212 17 Avenue SW"],
    ["1212 17 ave s.w.", "1212 17 Avenue SW"],
    ["5 east liberty st", "5 East Liberty Street"],
    ["12 avenue de l'e", "12 avenue de l'Église"],
    ["300 front st", "300 Front Street West"],
  ])("%s can be %s", (typed, address) => expect(keepsDirection(typed, address)).toBe(true));

  test.each([
    ["3393 east 27th avenue", "3393 West 27th Avenue"],
    ["453 12th ave w", "453 East 12th Avenue"],
    ["1000 w sherbrooke st", "1000 rue Sherbrooke Est"],
    ["1000 sherbrooke est", "1000 rue Sherbrooke Ouest"],
    ["1212 17 ave ne", "1212 17 Avenue SW"],
    ["1212 17 ave north east", "1212 17 Avenue NW"],
    ["100 27th st s", "100 27th Street West"],
  ])("%s is not %s", (typed, address) => expect(keepsDirection(typed, address)).toBe(false));
});

test("a search leaves out the wrong side of town and names each address once", async () => {
  const place = (label: string) => ({ label, district: "Vancouver", lat: 49, lon: -123 });
  const places = await searchTyped("5-3393 east 27th avenue", async (typed) => {
    expect(typed).toBe("3393 east 27th avenue");
    return [place("3393 West 27th Avenue"), place("3393 East 27th Avenue"), place("3393 East 27th Avenue")];
  });
  expect(places).toEqual([place("3393 East 27th Avenue")]);
});
