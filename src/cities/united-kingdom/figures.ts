const NUMBER_WORDS = [
  "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];
const FLOOR_NUMBER = `(?:\\d{1,2}(?:\\.5)?|${NUMBER_WORDS.join("|")}|single)`;
const JOINED = "(?: ?[,/&-] ?(?:and |to |part )?| (?:and|to|or) (?:part )?| part )";

/** "part 3, part 4 storey", "8 to 25 storeys", "39, 24 and 17 storeys", "two storey". */
const STOREYS = new RegExp(
  `(?<![\\d,.] ?)\\b(${FLOOR_NUMBER}(?:${JOINED}${FLOOR_NUMBER})*)[ -]stor(?:e?y|ies|eys)\\b(?! (?:(?:side|rear|front|roof|upwards?|wrap|infill|glazed)\\b|extension|addition))`,
  "gi",
);
/** "Ground plus 21 storeys" is 22 floors, "three additional storeys" sit on an old building. */
const UNCLEAR_STOREYS = /\bplus (?:\w+ ){0,3}?(?:storeys?|floors?)\b|\b(?:additional|extra|existing|new) (?:\w+ ){0,3}?storeys?\b/i;

/** "2 bed", "three-bedroom", "2b3p" for two bedrooms and three people. */
const BEDROOMS = "(?:(?:\\d|one|two|three|four|five|six)[ -]?bed(?:room(?:ed)?)?s?|\\d ?b ?\\d ?p)";
const HOME = "(?:dwellings?|dwelling ?houses?|houses?|bungalows?|flats?|homes?|apartments?|maisonettes?|residential units?)";
/** "59 residential dwellings", "20no one bed flats", "4 x 2 bed", but not "two storey dwellings". */
const HOME_COUNT = new RegExp(
  `\\b(\\d{1,2},\\d{3}|\\d{1,4}|${NUMBER_WORDS.join("|")}) ?(?:x (?:${BEDROOMS}|studio)\\b|(?:(?:no|x|new|net|high quality|self contained|residential|affordable|private|dwelling|detached|semi|terraced?|mews|town|family|student|cluster|\\w+ storey|${BEDROOMS}) ){0,5}${HOME}\\b(?! (?:bedspace|kitchen)))`,
  "gi",
);
/** What may stand between the parts of one list: "4 x 2 bed flats, 2 x 3 bed flats and 1 house". */
const SAME_LIST = /^ ?(?:flats?|units?|houses?|dwellings?|homes?|apartments?)?(?: ?\([^)]*\))? ?(?:,|;|and|&|, and|\+|plus)? ?(?:the )?$/i;
/** One home: "a two storey dwelling", "new 3 bed detached house". Not a public house or a warehouse. */
const ONE_HOME = new RegExp(
  "(?:\\b(?:erect(?:ion of)?|construct(?:ion of)?|build)(?: (?:end of|(?!(?:and|to|with|for|of|at)\\b)[\\w,-]+)){0,9}?" +
    `|^(?:(?:proposed|new|new build|replacement|a|end of|semi|detached|attached|terraced?|\\w+ storey|${BEDROOMS}) )*(?:proposed|new|new build|replacement|detached|attached|terraced?|${BEDROOMS}))` +
    " (?<!public |guest |club )(?:dwelling|dwelling ?house|house|bungalow)\\b(?! (?:to|containing|comprising|into|and (?:a|an|one)\\b))",
  "i",
);
/** "Sanctuary House" is a name, not a home. */
const NAMED_HOUSE = /[A-Z][a-z]+ House$/;
/** Whatever is said before this is about the old building. */
const NEW_WORK = /\b(?:erect(?:ion|ing)?|construct(?:ion|ing)?|provide|comprising|development of|replace(?:d|ment) (?:with|by))\b/i;

function toNumber(word: string) {
  const lower = word.toLowerCase();
  if (lower === "single") return 1;
  return NUMBER_WORDS.indexOf(lower) + 1 || Math.floor(Number(lower.replace(",", "")));
}

const afterVerb = (description: string) => description.slice(Math.max(0, description.search(NEW_WORK)));

/** The tallest part of a new building, or nothing when the text leaves room for doubt. */
export function floorsInText(description: string) {
  const text = afterVerb(description);
  if (UNCLEAR_STOREYS.test(text)) return undefined;
  const heights = [...text.matchAll(STOREYS)].flatMap(([, numbers]) => {
    const all = [...numbers.matchAll(new RegExp(FLOOR_NUMBER, "gi"))].map(([word]) => toNumber(word));
    // "Six, two storey houses" are six houses.
    return /^[\w.]+, [\w.]+$/.test(numbers) ? all.slice(-1) : all;
  });
  return heights.length > 0 ? Math.max(...heights) : undefined;
}

/** The number of homes: one total, or one list to add up. Two unrelated numbers count as doubt. */
export function homesInText(description: string) {
  const text = afterVerb(description);
  const totals: number[] = [];
  let end = -1;
  for (const match of text.matchAll(HOME_COUNT)) {
    const count = toNumber(match[1]);
    if (end >= 0 && SAME_LIST.test(text.slice(end, match.index))) totals[totals.length - 1] += count;
    else totals.push(count);
    end = match.index + match[0].length;
  }
  if (totals.length === 0) {
    const [home] = ONE_HOME.exec(text) ?? [];
    return home && !NAMED_HOUSE.test(home) ? 1 : undefined;
  }
  return new Set(totals).size === 1 ? totals[0] : undefined;
}

const WORKSPACE = /\b(\d{1,3}(?:,\d{3})+|\d{2,6})(?:[.-]\d+)? ?(?:sq ?\.? ?m(?:et(?:er|re)s?)?|m2|m²|square met(?:er|re)s?)(?![a-z])/i;

/** The first floor space in square meters that the text mentions. */
export function workspaceInText(description: string) {
  const [, amount] = description.match(WORKSPACE) ?? [];
  return amount ? toNumber(amount) : undefined;
}

/** Basements and rooms in the roof explain a small gap between form and text. A big one means that one is wrong. */
export function agreedFloors(inForm: number, inText: number | undefined) {
  if (!inForm || !inText) return inForm || inText;
  return Math.abs(inForm - inText) <= 2 ? inForm : undefined;
}

/** Forms are typed in by hand, and some list every home twice. The text is what the council decides on. */
export function agreedHomes(inForm: number, inText: number | undefined) {
  if (!inForm || !inText) return inForm || inText;
  const close = Math.abs(inForm - inText) <= Math.max(1, inText / 10);
  return close || inForm === 2 * inText ? inText : undefined;
}

/** A tower with hardly any homes is an office with a flat, or a typing error. Only the text can tell. */
export function plausibleFigures(floors: number | undefined, homes: number | undefined, floorsInText: number | undefined) {
  if (!floors || !homes || floors < 6) return { floors, homes };
  const isTower = floors >= 10;
  if (homes >= (isTower ? 1.5 : 0.5) * floors) return { floors, homes };
  return { floors: isTower && !floorsInText ? undefined : floors, homes: undefined };
}
