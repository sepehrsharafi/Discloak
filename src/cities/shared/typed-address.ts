import type { Place } from "../types";

/** What people type into the address search of any Canadian city, in English and in French. */

const UNIT_WORDS = "apt|app|appt|apartment|appartement|unit|unité|suite|bureau|floor|étage|etage|penthouse";
/** Too short to trust without a number: "ste 200", but not the "ste" of Sainte-Catherine. */
const SHORT_UNIT_WORDS = "ste|bur|fl|ph|condo|room|rm|local|porte|level";
const END = "(?!\\p{L})";

/** The ways to name an apartment, an office or a floor. */
const UNIT = new RegExp(
  [
    // "5th floor", "3e étage"
    `(?<![\\p{L}\\p{N}])\\d+ ?(?:st|nd|rd|th|e|er|re|[eèi]+me)? (?:floor|fl|étage|etage)${END}`,
    // "apt 5", "app. 5", "unit #12B", "suite200"
    `(?<![\\p{L}\\p{N}])(?:${UNIT_WORDS}|${SHORT_UNIT_WORDS})${END}\\.? ?#? ?\\p{L}{0,2}\\d+\\p{L}?${END}`,
    // "unit B", and "unit" while the rest is still being typed
    `(?<![\\p{L}\\p{N}])(?:${UNIT_WORDS})${END}\\.? ?#?(?: ?\\p{L}${END}|$)`,
    // "#5"
    "# ?[\\p{L}\\p{N}]*",
  ].join("|"),
  "giu",
);

/** "Toronto ON M5E 1E5" after an address, but not the Toronto of "5 Toronto Street". */
const CITY =
  /[\s,]+(?:toronto|montr[eé]al|vancouver|calgary|edmonton)(?:[\s,]+(?:on|ontario|qc|qu[eé]bec|bc|ab|alberta))?(?:[\s,]+[a-z]\d[a-z] ?\d[a-z]\d)?$/i;

const tidy = (text: string) => text.replace(/\s+/g, " ").replace(/^[\s,–-]+|[\s,–-]+$/g, "");

/** Takes something out of an address, unless no number and street would be left. */
function without(part: RegExp, address: string) {
  const rest = tidy(address.replace(part, " "));
  return /^\w+\S*,? \S/.test(rest) && /^\S*\d/.test(rest) ? rest : address;
}

/** "5-1200 rue St-Denis", "B-1200 rue St-Denis", "12-14 Main Street", "10125 - 108 Street". */
const TWO_NUMBERS = /^((?:ph)?\d*[a-z]?) ?[-–] ?(\d{1,5}(?:[a-z]|st|nd|rd|th|re|er)?) (.+)$/i;
/** After "10125 - 108" this shows that the second number is a street. */
const ONLY_STREET_TYPE = /^(?:st|street|ave?|avenue)\b\.?(?: [nsew. ]+| (?:north|south|east|west| )+)?$/i;
const WIDEST_SITE = 100;

/** One site can have the numbers 12 to 14, but not 15 to 12 or 5 to 1200. */
function canBeOneSite(first: string, second: string) {
  const width = Number(second) - Number(first);
  return width > 0 && width <= WIDEST_SITE && width % 2 === 0;
}

/**
 * The address in what someone typed, without an apartment, a city or a postal
 * code. Usually one, but "12-14 Main Street" gives number 12 and number 14: it
 * is one site with two numbers, or apartment 12 at number 14.
 */
export function readTyped(query: string): string[] {
  const building = without(CITY, without(UNIT, tidy(query)));
  // "1200, rue Sainte-Catherine, Montréal": only the second comma ends the address.
  const [address] = building.replace(/#/g, "").trim().replace(/^([\w-]*\d[a-z]?), ?/i, "$1 ").split(",");

  const [, first, second, street] = address.match(TWO_NUMBERS) ?? [];
  if (!first) return [address];
  if (ONLY_STREET_TYPE.test(street)) return [`${first} ${second} ${street}`];
  return canBeOneSite(first, second) ? [`${first} ${street}`, `${second} ${street}`] : [`${second} ${street}`];
}

/* ---------- Directions ---------- */

const DIRECTIONS: Record<string, string> = {
  E: "E", EAST: "E", EST: "E", W: "W", WEST: "W", OUEST: "W", N: "N", NORTH: "N", NORD: "N", S: "S", SOUTH: "S", SUD: "S",
  NE: "NE", NORTHEAST: "NE", NW: "NW", NORTHWEST: "NW", SE: "SE", SOUTHEAST: "SE", SW: "SW", SOUTHWEST: "SW",
};

/** The words after the house number, without accents. "S. W." and "South West" become one word. */
const streetWords = (address: string) =>
  address
    .normalize("NFD")
    .replace(/[\p{Diacritic}.'’]/gu, "")
    .toUpperCase()
    .replace(/\b(NORTH|SOUTH) (EAST|WEST)\b|\b([NS]) ([EW])\b/g, (both) => both.replace(" ", ""))
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)
    .slice(1);

/**
 * Whether an address lies in the direction someone typed. East 27th Avenue is
 * kilometers away from West 27th Avenue. The last word may be half-typed, so
 * "800 w" still finds Water Street.
 */
export function keepsDirection(typed: string, address: string) {
  const listed = streetWords(address);
  const words = streetWords(typed);
  const last = words.pop();
  const directions = listed.map((word) => DIRECTIONS[word]).filter(Boolean);
  if (words.some((word) => DIRECTIONS[word] && !directions.includes(DIRECTIONS[word]))) return false;

  if (!last || !Object.keys(DIRECTIONS).some((direction) => direction.startsWith(last))) return true;
  // "O" is short for Ouest, but only after a street: "793 O Connor" is a name.
  const meant = last === "O" ? "W" : DIRECTIONS[last];
  const namesLeft = listed.filter((word) => !words.some((other) => word.startsWith(other)));
  return namesLeft.some((word) => word.startsWith(last)) || directions.some((direction) => meant && direction.startsWith(meant));
}

/* ---------- Searching ---------- */

/** Asks a city for a typed address. Leaves out the opposite side of town, and everything it names twice. */
export async function searchTyped(query: string, search: (address: string) => Promise<Place[]>): Promise<Place[]> {
  const found = await Promise.all(
    readTyped(query).map(async (typed) => (await search(typed)).filter(({ label }) => keepsDirection(typed, label))),
  );
  const places = new Map<string, Place>();
  for (const place of found.flat()) {
    const name = `${place.label}, ${place.district}`;
    if (!places.has(name)) places.set(name, place);
  }
  return [...places.values()];
}
