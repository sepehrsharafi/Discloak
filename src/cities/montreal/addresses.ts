/** Montréal writes the number first and the type of street in small letters: "1200 rue Sainte-Catherine Est". */

const DIRECTIONS: Record<string, string> = { E: "Est", N: "Nord", O: "Ouest", S: "Sud" };

/** Permits write "1685  avenue de l' Église", "4521 A rue Fabre" and "47 4e Sud Avenue". */
export const tidyAddress = (line: string) =>
  line
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(['’]) /g, "$1")
    .replace(/^(\d+) ([A-Z]) /, "$1$2 ")
    .replace(/^(\S+ \d+r?e) (Est|Nord|Ouest|Sud) (Avenue|Rue)$/, "$1 $3 $2");

export type AddressRow = {
  ADDR_DE: string;
  GENERIQUE: string;
  LIEN: string | null;
  SPECIFIQUE: string;
  /** X when the street has no direction. */
  ORIENTATION: string;
};

/** The address list keeps the parts of a street name in columns of their own. */
export function addressFromParts({ GENERIQUE, LIEN, SPECIFIQUE, ORIENTATION }: AddressRow, number: string | number) {
  // "8e Avenue", but "avenue du Parc" and "rue d'Iberville".
  const street = /^\d+r?e$/.test(SPECIFIQUE)
    ? `${SPECIFIQUE} ${GENERIQUE[0].toUpperCase()}${GENERIQUE.slice(1)}`
    : [GENERIQUE, LIEN, SPECIFIQUE].filter(Boolean).join(" ").replace("' ", "'");
  return [number, street, DIRECTIONS[ORIENTATION]].filter(Boolean).join(" ");
}

const STREET_WORDS = new Set(
  (
    "RUE AVENUE AVE AV BOULEVARD BOUL BLVD BD CHEMIN CH PLACE PL TERRASSE ALLEE CROISSANT CARRE COURS CERCLE IMPASSE " +
    "MONTEE PROMENADE ROUTE RUELLE SQUARE VOIE STREET ST ROAD RD DE DU DES LA LE LES L D EST OUEST NORD SUD EAST WEST NORTH SOUTH E O N S W"
  ).split(" "),
);

/** Without accents, so "cote des neiges" finds "chemin de la Côte-des-Neiges". */
export const plainWords = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);

/** Words that name the street, without "rue de la" and the like. "St-Denis" is Saint-Denis, but "Peel St" is a street. */
export const nameWords = (text: string) =>
  plainWords(text)
    .map((word, index, all) => (word === "STE" ? "SAINTE" : word === "ST" && index < all.length - 1 ? "SAINT" : word))
    .filter((word) => !STREET_WORDS.has(word));

const TYPED_DIRECTIONS: Record<string, string> = {
  E: "EST", EST: "EST", EAST: "EST", O: "OUEST", OUEST: "OUEST", W: "OUEST", WEST: "OUEST",
  N: "NORD", NORD: "NORD", NORTH: "NORD", S: "SUD", SUD: "SUD", SOUTH: "SUD",
};

/** How many of the typed words an address has, or 0 when it is another one. The last word may be half-typed. */
export function matchTyped(address: string, typed: string) {
  const listed = plainWords(address);
  const wanted = nameWords(typed);
  const direction = TYPED_DIRECTIONS[plainWords(typed).at(-1) ?? ""];
  if (direction && !listed.includes(direction)) return 0;
  const isMatch = wanted.every((word, index) =>
    index === wanted.length - 1 ? listed.some((other) => other.startsWith(word)) : listed.includes(word),
  );
  return isMatch ? 1 + plainWords(typed).filter((word) => listed.includes(word)).length : 0;
}
