import { SHORT_FORMS } from "@/photos/address-key";
import { typingMistakes } from "./typing-mistakes";

/** On top of what addresses of photos need. That list stays as it is, because its results are stored. */
const MORE_SHORT_FORMS: Record<string, string> = {
  parkway: "pkwy", highway: "hwy", circle: "cir", alley: "aly", plaza: "plz", trail: "trl", expressway: "expy",
  gardens: "gdns", grove: "gr", close: "cl", mount: "mt", fort: "ft", heights: "hts", esplanade: "esp",
  chemin: "ch", impasse: "imp", allee: "all", passage: "pass", route: "rte", faubourg: "fg",
  northwest: "nw", northeast: "ne", southwest: "sw", southeast: "se", and: "", bway: "broadway", lex: "lexington",
};

/** The kinds of street and the directions. Many people leave them out or mix them up. */
const LOOSE = new Set([
  "st", "ave", "rd", "pl", "blvd", "dr", "ln", "ct", "sq", "ter", "pde", "cres", "pkwy", "hwy", "cir", "aly", "plz", "trl",
  "expy", "gdns", "gr", "cl", "way", "walk", "row", "esp", "rue", "ch", "imp", "all", "pass", "rte", "quai", "cours",
  "n", "s", "e", "w", "nw", "ne", "sw", "se", "the", "de", "du", "des", "la", "le", "les", "l", "d",
]);

const DIRECTIONS = new Set(["n", "s", "e", "w", "nw", "ne", "sw", "se"]);

/** To compare names, whatever the order of their words. */
export const nameKey = (street: string) => streetWords(street).sort().join(" ");
export const nameKeyWithoutDirection = (street: string) => streetWords(street).filter((word) => !DIRECTIONS.has(word)).sort().join(" ");

export const isLoose = (word: string) => LOOSE.has(word);

/** One spelling for every way to write a street: "W. 72nd Street" and "west 72 st" are both "w 72 st". */
export function streetWords(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    // "Queen's" is one word, "L'Hôpital" is two.
    .replace(/\b([ld])['’]/g, "$1 ")
    .replace(/['’.]/g, "")
    .split(/[^a-z0-9]+/)
    .map((word) => word.replace(/^(\d+)(?:st|nd|rd|th|e|er|eme)$/, "$1"))
    .map((word) => SHORT_FORMS[word] ?? MORE_SHORT_FORMS[word] ?? word)
    .filter(Boolean);
}

const LONG_FORMS = Object.entries({ ...SHORT_FORMS, ...MORE_SHORT_FORMS }).filter(([, short]) => LOOSE.has(short));

/** "boul" is on its way to "boulevard". Someone who stops there gets the same streets as with the whole word. */
export const finishedKind = (word: string) =>
  word.length < 3 ? undefined : LONG_FORMS.find(([long]) => long !== word && long.startsWith(word))?.[1];

/** "aveune" is a mistyped "avenue", unless a street has that name. */
export const mistypedKind = (word: string) =>
  word.length < 5 ? undefined : LONG_FORMS.find(([long]) => long.length >= 5 && typingMistakes(word, long, 1) === 1)?.[1];

export type Reading = { number?: string; street: string };

/** "Flat 2, 45 Amhurst Road", and the way Australians write it: "2/45 Smith Street" or "Unit 2/45 Smith Street". */
const UNIT_IN_FRONT = /^\s*(?:(?:flat|unit|apt|apartment|suite)\.?\s*#?\s*\w+[\s,/]+|\d+[a-z]?\s?\/\s?)(?=\d)/i;
const NUMBER = String.raw`\d+[a-z]?(?:\s?[-–]\s?\d+[a-z]?)?(?:\s(?:bis|ter|quater)\b)?`;
const NUMBER_FIRST = new RegExp(String.raw`^(${NUMBER})[\s,]+(\S.*)$`, "i");
const NUMBER_LAST = new RegExp(String.raw`^([^\d\s].*?)[\s,]+(${NUMBER})$`, "i");
const ORDINAL = /^\d+(?:st|nd|rd|th|e|er|[eè]me)\b/i;

/**
 * What someone may mean, the likeliest first. "72nd Street" is a street, "72
 * Pine" a house, and "100 Avenue Road" could be either until the list of
 * streets has the last word.
 */
export function readTyped(query: string): Reading[] {
  const text = query.replace(UNIT_IN_FRONT, "").trim().replace(/\s+/g, " ");
  const whole = { street: text };
  if (ORDINAL.test(text)) return [whole];
  const [, first, rest] = text.match(NUMBER_FIRST) ?? [];
  if (first) {
    const house = { number: first.toUpperCase().replace(/\s?[-–]\s?/, "-"), street: rest };
    return streetWords(rest).every(isLoose) ? [whole, house] : [house];
  }
  const [, street, last] = text.match(NUMBER_LAST) ?? [];
  return last ? [{ number: last.toUpperCase(), street }, whole] : [whole];
}
