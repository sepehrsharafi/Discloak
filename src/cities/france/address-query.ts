import { districtFromPostcode, type Commune } from "./communes";
import { streetKey, withoutAccents } from "./streets";

/** What someone typed, taken apart. */
export type AddressQuery = {
  /** The number and the street, which is all the geocoder needs. */
  text: string;
  /** The arrondissement, when they gave one: "75111". */
  district?: string;
};

const ORDINAL = "(?:er|e|nd|i?eme)";
const FLOOR = new RegExp(`(?:^|[ ,]+)\\d{1,2} ?${ORDINAL}? etage(?=[ ,]|$)`);
const FLAT = /[ ,]+(?:apt|appt?|appartement|batiment|esc|escalier)\.? ?\w{1,3}(?=,|$)/;
const DISTRICT = new RegExp(`[ ,]+(\\d{1,2}) ?${ORDINAL}(?: arr\\w*)?$`);

/** Words that say what kind of street it is, but not which one. */
const STREET_TYPES = new Set([
  "RUE", "AVENUE", "BOULEVARD", "PLACE", "IMPASSE", "CHEMIN", "ALLEE", "SQUARE", "COURS", "ROUTE", "PASSAGE", "TRAVERSE",
  "MONTEE", "QUAI", "FAUBOURG", "VILLA", "CITE",
]);
const wordsOf = (street: string) => streetKey(street).split(" ").filter(Boolean);
const namesStreet = (text: string) => wordsOf(text.replace(/^\d+ ?/, "")).some((word) => !STREET_TYPES.has(word));

/** Reads "3e etage, 10 rue Oberkampf 75011 Paris". Null when it names a postcode of another town. */
export function readAddressQuery(commune: Commune, query: string): AddressQuery | null {
  let text = withoutAccents(query).toLowerCase().replace(/\s+/g, " ").replace(FLOOR, " ").replace(FLAT, "");
  let district: string | undefined;
  const postcode = text.match(/\b\d{5}\b/)?.[0];
  if (postcode) {
    const known = districtFromPostcode(commune, postcode);
    if (!known) return null;
    district = known;
    text = text.replace(postcode, " ");
  }
  text = text.replace(/[ ,]+france *$/, "").trim();
  const inCity = new RegExp(`[ ,]+${commune.id}(?:[ ,]+(\\d{1,2}) ?${ORDINAL}?(?: arr\\w*)?)?$`).exec(text);
  // "20 rue de Paris" is a street, "20 rue de Rivoli Paris" is a street in Paris.
  const isTown = inCity !== null && namesStreet(text.slice(0, inCity.index));
  const inDistrict = isTown ? inCity : DISTRICT.exec(text);
  if (inDistrict) text = text.slice(0, inDistrict.index);
  if (inDistrict?.[1]) district = districtFromPostcode(commune, `${commune.department}0${inDistrict[1].padStart(2, "0")}`) ?? undefined;
  return { text: text.replace(/[ ,]+/g, " ").trim(), district };
}

/** The number of letters to change, add or drop to get from one word to the other. */
function typos(one: string, other: string) {
  let row = Array.from({ length: other.length + 1 }, (_, index) => index);
  for (let i = 1; i <= one.length; i++) {
    const next = [i];
    for (let j = 1; j <= other.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (one[i - 1] === other[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[other.length];
}

const isSameWord = (typed: string, known: string) => {
  const allowed = /\d/.test(typed) || typed.length < 4 ? 0 : typed.length < 8 ? 1 : 2;
  return typed === known || (allowed > 0 && typos(typed, known) <= allowed);
};

/**
 * Whether an address has the number and every word that was typed. The geocoder
 * drops what it does not know, so "10 cours Emile Zola Villeurbanne" found a
 * Rue Emile Zola in Lyon. The last word may be unfinished.
 */
export function isWanted(text: string, address: string) {
  const [, number, street] = text.match(/^(\d+)? ?(?:(?:bis|ter|quater|[a-f])\b(?= \S))? ?(.*)$/) ?? [];
  if (number && number !== address.match(/^\d+/)?.[0]) return false;
  const known = wordsOf(address);
  const typed = wordsOf(street);
  const unfinished = street.toUpperCase().split(/[^A-Z0-9]+/).at(-1)!;
  return typed.every((word, index) => {
    if (known.some((other) => isSameWord(word, other))) return true;
    if (index < typed.length - 1) return false;
    // A number at the end is the start of a postcode or an arrondissement.
    return /^\d+$/.test(word) || known.some((other) => other.startsWith(unfinished));
  });
}
