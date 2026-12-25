import { describe, expect, test } from "vitest";
import { oneSpellingEach, withoutUnit } from "./places";

describe("an apartment or suite is not part of the address", () => {
  test.each([
    "350 5th ave apt 3", "350 5th ave, apt. 12-B", "350 5th ave apartment 3a", "350 5th ave unit 5c", "350 5th ave suite 4000",
    "350 5th ave ste 300", "350 5th ave fl 3", "350 5th ave floor 12", "350 5th ave 3rd floor", "350 5th ave #3", "350 5th ave # 4b",
    "350 5th ave apt", "350 5th ave #", "apt 3, 350 5th ave", "#4b 350 5th ave",
  ])("%s", (query) => expect(withoutUnit(query)).toBe("350 5th ave"));

  test("what follows it stays", () => {
    expect(withoutUnit("350 5th ave apt 3, brooklyn")).toBe("350 5th ave, brooklyn");
    expect(withoutUnit("350 5th ave unit b brooklyn")).toBe("350 5th ave brooklyn");
  });

  test.each(["300 fl", "300 flatbush ave", "12 union st", "1 penn plaza", "100 st nicholas ave", "aptos", "25 e 4 st"])(
    "%s has none",
    (query) => expect(withoutUnit(query)).toBe(query),
  );
});

describe("one suggestion per address", () => {
  const names = (query: string, ...items: [name: string, lotId: string][]) =>
    oneSpellingEach(items.map(([name, lotId]) => ({ name, lotId })), query).map(({ name }) => name);

  test("the odd spelling goes, in whatever order they come", () => {
    expect(names("2 b'way", ["2 B'WAY", "1"], ["2 BROADWAY", "1"], ["2 BROADWAY", "4"])).toEqual(["2 BROADWAY", "2 BROADWAY"]);
    expect(names("1129 lex", ["1129 LEXINGTON AVENUE", "1"], ["1129 LEX AVENUE", "1"])).toEqual(["1129 LEXINGTON AVENUE"]);
  });

  test("between two full spellings, the one that was typed wins", () => {
    expect(names("1 centre st", ["1 CENTER STREET", "1"], ["1 CENTRE STREET", "1"])).toEqual(["1 CENTRE STREET"]);
    expect(names("100 st nicholas ave", ["100 SAINT NICHOLAS' AVENUE", "1"], ["100 ST NICHOLAS AVENUE", "1"])).toEqual([
      "100 ST NICHOLAS AVENUE",
    ]);
  });

  test("an odd spelling stays when there is no other, and so do other houses", () => {
    expect(names("2 b'way", ["2 B'WAY", "1"])).toEqual(["2 B'WAY"]);
    expect(names("2 broadway", ["2 BROADWAY", "1"], ["4 BROADWAY", "1"])).toEqual(["2 BROADWAY", "4 BROADWAY"]);
  });
});
