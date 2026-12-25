import { isType, plainWord } from "./addresses";

/** Finds one address in what lobbyists write: "10201 and 10267-75 W. Pico Blvd., Los Angeles, CA 90064". */

const DIRECTIONS = new Set(["NORTH", "SOUTH", "EAST", "WEST"]);
/** What can follow a street without a type: "1000 S Vermont, Los Angeles" is sometimes written without the comma. */
const PLACE = /^(?:LOS|LA|HOLLYWOOD|VENICE|CHICAGO|AUSTIN|\d{5})$/;
/** Longer rows of house numbers are typing mistakes. */
const WIDEST_ROW = 400;

type Street = { direction?: string; name: string; type?: string; side?: string };
type Row = { from: number; to: number };
export type Wanted = Street & { number: number };

/** "S GRAND AVE" in its parts, all spelled out. What follows the street is left out. */
function readStreet(words: string[]): Street | null {
  const plain = words.map(plainWord);
  const hasDirection = DIRECTIONS.has(plain[0]) && plain.length > 1 && !(plain.length === 2 && isType(words[1]));
  const rest = hasDirection ? plain.slice(1) : plain;
  // The type is the first one after the name: "GRAND VIEW ST" has two, and the name keeps the first.
  let end = rest.findIndex((_, index) => index > 0 && isType(rest[index]) && !isType(rest[index + 1] ?? ""));
  const place = rest.findIndex((word, index) => index > 0 && PLACE.test(word));
  if (place > 0 && (end < 0 || place < end)) {
    end = -1;
    rest.length = place;
  }
  const name = (end < 0 ? rest : rest.slice(0, end)).join(" ");
  if (!name) return null;
  const side = end > 0 && DIRECTIONS.has(rest[end + 1]) ? rest[end + 1] : undefined;
  return { direction: hasDirection ? plain[0] : undefined, name, type: end < 0 ? undefined : rest[end], side };
}

const tidy = (text: string) =>
  text
    .toUpperCase()
    .replace(/[.'’]/g, "")
    .replace(/[–—]/g, "-")
    // "2321FLOWER ST" lost its space.
    .replace(/\b(\d{2,5})([A-Z]{3,})/g, "$1 $2")
    .replace(/\s*(?:&|\/|;|\bAND\b|\bTHROUGH\b)\s*/g, ", ")
    .replace(/\s+/g, " ");

/** "10267-75" is 10267 to 10275. */
function readRow(numbers: string): Row {
  const [first, last] = numbers.split("-").map((number) => number.trim().replace(/\D/g, ""));
  const from = Number(first);
  const to = last ? Number(last.length < first.length ? first.slice(0, first.length - last.length) + last : last) : from;
  return to >= from && to - from <= WIDEST_ROW ? { from, to } : { from, to: from };
}

const NUMBER = String.raw`\d{1,5}[A-Z]?(?: ?- ?\d{1,5}[A-Z]?)?`;
const SITE = new RegExp(String.raw`(?<![\w-])((?:${NUMBER}, ?)*${NUMBER}) ([A-Z0-9][A-Z0-9 ]*)`, "g");

/** Every address in a text, as rows of house numbers on a street. */
function sitesIn(text: string) {
  return [...tidy(text).matchAll(SITE)].flatMap(([, numbers, words]) => {
    const street = readStreet(words.trim().split(" "));
    return street ? [{ rows: numbers.split(",").map(readRow), street }] : [];
  });
}

/** The address as the site writes it: "1200 South Grand Avenue". Of "1500-42 Market Street" the first number counts. */
export function readWanted(address: string): Wanted | null {
  const [, number, words] = tidy(address.split(",")[0]).match(/^(\d+)[A-Z]?(?:-\d+[A-Z]?)? (.+)$/) ?? [];
  const street = words ? readStreet(words.split(" ")) : null;
  return street && { ...street, number: Number(number) };
}

const agree = (one?: string, other?: string) => !one || !other || one === other;

/**
 * Whether a text names this address. `anyDirection` lets "1200 Grand" pass for
 * 1200 South Grand, which is only right where there is no 1200 North Grand.
 */
export function namesSite(text: string, wanted: Wanted, anyDirection = false) {
  return sitesIn(text).some(({ rows, street }) => {
    if (street.name !== wanted.name || !agree(street.type, wanted.type) || !agree(street.side, wanted.side)) return false;
    if (street.direction !== wanted.direction && !(anyDirection && !street.direction)) return false;
    return rows.some(({ from, to }) => wanted.number >= from && wanted.number <= to && (wanted.number - from) % 2 === 0);
  });
}

const ORDINAL_WORDS = ["FIRST", "SECOND", "THIRD", "FOURTH", "FIFTH", "SIXTH", "SEVENTH", "EIGHTH", "NINTH", "TENTH"];

/** What to ask a dataset for, before `namesSite` makes the real decision. */
export function roughNames({ name }: Wanted) {
  const [first, ...rest] = name.split(" ");
  const number = Number(first);
  if (!(number > 0)) return [name];
  const suffix = /1[1-3]$/.test(first) ? "TH" : (["TH", "ST", "ND", "RD"][number % 10] ?? "TH");
  return [`${first}${suffix}`, ORDINAL_WORDS[number - 1]].filter(Boolean).map((word) => [word, ...rest].join(" "));
}
