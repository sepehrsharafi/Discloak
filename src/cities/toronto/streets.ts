import { titleCase } from "@/lib/text";

export const STREET_TYPES: Record<string, string> = {
  AVE: "Avenue", BLVD: "Boulevard", CRCL: "Circle", CRCT: "Circuit", CRES: "Crescent", CRT: "Court", CT: "Court",
  DR: "Drive", GDNS: "Gardens", GRN: "Green", GRV: "Grove", GT: "Gate", HTS: "Heights", LN: "Lane", PK: "Park",
  PKWY: "Parkway", PL: "Place", PT: "Point", PTWY: "Pathway", RD: "Road", SQ: "Square", ST: "Street", TER: "Terrace",
  TRL: "Trail", WDS: "Woods",
};
const DIRECTIONS: Record<string, string> = { E: "East", N: "North", S: "South", W: "West" };

/** Older records shout: "87 MCCOWAN RD". The city's address list writes "87 McCowan Rd". */
export function listedAddress(line: string) {
  const tidy = line.trim().replace(/\s+/g, " ");
  if (tidy !== tidy.toUpperCase()) return tidy;
  return titleCase(tidy)
    .replace(/\bMc([a-z])/g, (_, next: string) => `Mc${next.toUpperCase()}`)
    // "The West Mall" is a name.
    .replace(/^(\d\S*) the /, "$1 The ");
}

/** The same in full words: "589 Eglinton Avenue East". */
export function fullAddress(line: string) {
  const words = listedAddress(line).split(" ");
  const direction = words.length > 2 ? DIRECTIONS[words.at(-1)!] : undefined;
  if (direction) words[words.length - 1] = direction;
  // Only the last word is a type: "15 St Clair Ave W" is on St Clair Avenue West.
  const at = words.length - (direction ? 2 : 1);
  const type = STREET_TYPES[words[at].toUpperCase()];
  if (type && at > 1) words[at] = type;
  return words.join(" ");
}

const SHORT_FORMS: Record<string, string> = {
  ...Object.fromEntries(
    [...Object.entries(STREET_TYPES), ...Object.entries(DIRECTIONS)].map(([short, long]) => [long.toUpperCase(), short]),
  ),
  AV: "AVE", COURT: "CRT", CT: "CRT", CR: "CRES", SAINT: "ST",
};

const wordsOf = (address: string) =>
  address.toUpperCase().replace(/['’.]/g, "").replace(/[^A-Z0-9-]+/g, " ").trim().split(" ");

const shorten = (word: string) => SHORT_FORMS[word] ?? word;

/** One spelling per address, so "15 St. Clair Avenue West" and "15 ST CLAIR AVE W" compare equal. */
export const normalizeAddress = (address: string) => wordsOf(address).map(shorten).join(" ");

/** The word that says most about a street: CLAIR in "St Clair Avenue West", CONNOR in "O'Connor Drive". */
export function tellingWord(street: string) {
  const words = wordsOf(street.replace(/['’]/g, " "));
  const names = words.filter((word) => !(shorten(word) in STREET_TYPES) && !(shorten(word) in DIRECTIONS));
  return (names.length > 0 ? names : words).toSorted((a, b) => b.length - a.length)[0];
}

/** Whether a house number in the list covers the one someone typed: "5A" covers 5, and "12-16" covers 12, 14 and 16. */
function coversNumber(listed: string, wanted: string) {
  const [, from, to = from] = listed.match(/^(\d+)[A-Z]?(?:-(\d+)[A-Z]?)?$/) ?? [];
  const number = /^\d+$/.test(wanted) ? Number(wanted) : NaN;
  return listed === wanted || (number >= Number(from) && number <= Number(to) && (number - Number(from)) % 2 === 0);
}

/**
 * How well an address continues what someone has typed so far: 2 when every
 * word is complete, 1 when the last one is half-typed, 0 when it is another
 * address. Words may be left out after the name, as in "200 King W".
 */
export function matchTyped(address: string, typed: string) {
  const [number, ...street] = wordsOf(address);
  const [typedNumber, ...words] = wordsOf(typed);
  if (!coversNumber(number, typedNumber)) return 0;
  let position = 0;
  let isHalfTyped = false;
  for (const [index, word] of words.entries()) {
    // The name comes first and cannot be left out.
    const find = (isMatch: (listed: string) => boolean) =>
      street.findIndex((listed, at) => (index === 0 ? at === 0 : at >= position) && isMatch(listed));
    let at = find((listed) => shorten(listed) === shorten(word));
    if (at < 0 && index === words.length - 1) {
      isHalfTyped = true;
      at = find((listed) => listed.startsWith(word));
    }
    if (at < 0) return 0;
    position = at + 1;
  }
  return isHalfTyped ? 1 : 2;
}
