import { expect, test } from "vitest";
import { fullAddress, matchTyped, normalizeAddress, tellingWord } from "./streets";

test.each([
  ["589 EGLINTON AVE E", "589 Eglinton Avenue East"],
  ["15 St Clair Ave W", "15 St Clair Avenue West"],
  ["87 MCCOWAN RD", "87 McCowan Road"],
  ["793 O'CONNOR DR", "793 O'Connor Drive"],
  ["273 THE WEST MALL", "273 The West Mall"],
  ["164 AVENUE RD", "164 Avenue Road"],
  ["100 Queen's Park", "100 Queen's Park"],
])("%s is written %s", (line, address) => expect(fullAddress(line)).toBe(address));

test("spelling does not matter when addresses are compared", () => {
  expect(normalizeAddress("15 St. Clair Avenue West")).toBe(normalizeAddress("15 ST CLAIR AVE W"));
  expect(normalizeAddress("15 St Clair Avenue West")).not.toBe(normalizeAddress("15 St Clair Avenue East"));
});

test("a half-typed address still finds its street", () => {
  expect(matchTyped("300 Front Street West", "300 front st")).toBe(2);
  expect(matchTyped("300 Front Street West", "300 front st we")).toBe(1);
  expect(matchTyped("100 Queensdale Avenue", "100 queen")).toBe(1);
  expect(matchTyped("300 Front Street East", "300 front street west")).toBe(0);
});

test("words after the name may be left out", () => {
  expect(matchTyped("200 King Street West", "200 king w")).toBe(2);
  expect(matchTyped("200 King Street East", "200 king w")).toBe(0);
  expect(matchTyped("200 St Clair Avenue West", "200 clair")).toBe(0);
  expect(matchTyped("12 Stanley Street", "12 st")).toBe(1);
});

test("one entry can stand for several house numbers", () => {
  expect(matchTyped("2208-2210 Kingston Road", "2210 kingston rd")).toBe(2);
  expect(matchTyped("2208-2210 Kingston Road", "2209 kingston rd")).toBe(0);
  expect(matchTyped("5A King Street East", "5 king st e")).toBe(2);
  expect(matchTyped("50 King Street East", "5 king st e")).toBe(0);
});

test("the search goes by the name, not by the street type", () => {
  expect(tellingWord("queen street west")).toBe("QUEEN");
  expect(tellingWord("O'Connor dr")).toBe("CONNOR");
  expect(tellingWord("avenue road")).toBe("AVENUE");
});
