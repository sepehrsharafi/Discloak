import type { ProjectKind } from "../types";

/** What the wording of a building permit says about the work. */

const WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
];
const NUMBER_OF_WORD = new Map([...WORDS.map((word, number) => [word, number] as const), ["single", 1], ["double", 2]]);

const COUNT = String.raw`(?:\d{1,3}|(?:twenty[- ])?(?:${[...NUMBER_OF_WORD.keys()].slice(1).join("|")}))`;

/** Reads "8", "Eight" and "Twenty-Two". */
const countOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[- ]/)
    .reduce((sum, part) => sum + (NUMBER_OF_WORD.get(part) ?? Number(part)), 0);

export const cleanText = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

/** Work inside or on a building that is already there. */
const WORK_ON_EXISTING =
  /\b(?:alt(?:eration|s\b)|addition|exten(?:sion|d)|refurb|renovat|fit[- ]?(?:out|off)|strip[- ]?out|intern(?:al|ally)\b|interior|tenanc|partial|temporary|relocat|upgrade|restoration|reinstate|rectif|repair|change of use|conver(?:sion|t)|redevelopment)/i;
/** Small or technical things that are called a building all the same. */
const NOT_A_BUILDING =
  /\b(?:sub-?station|switch ?board|pump house|shelter|amenit(?:y|ies)|toilet|kiosk|shed|out-?buildings?|glass ?house|greenhouse|cool room|display|stand|silos?|station|platform|modular|marquee|garage|scoreboard|poles?|canopy|fence|pergola|verandah?|hoarding|(?:brick|external) wall)\b/i;

const BUILDING =
  "buildings?|dwellings?|townhouses?|apartments?|residences?|warehouses?|hotel|towers?|dual occupancy|student accommodation|(?:mixed[- ]use|residential|apartment|office|commercial)[\\w ]{0,20} developments?|(?:mixed[- ]use|residential|apartment|office|commercial) developments?";
/** Up to so many words between "construction of" and the building, but none that point at something else. */
const upTo = (words: number) =>
  String.raw`(?:[ ,/&]+(?!(?:existing|to|for|at|under|door|roof\w*|re-roof\w*|wall|new opening|works)\b)[\w()&/-]+){0,${words}}?,? `;

const NEW_BUILDING = [
  // "Construction of a three (3) storey attached dwelling", "Construct an 11 storey retail, residential and carpark building"
  new RegExp(String.raw`\bconstruct(?:ion)?\b${upTo(11)}(?:${BUILDING})\b`, "i"),
  // "New multi storey commercial office development", "Proposed Small Second Dwelling"
  new RegExp(String.raw`\b(?:new|proposed)\b${upTo(6)}(?:${BUILDING})\b`, "i"),
  // "20 storey residential tower", "Proposed 32 Storey Mixed Use Development"
  new RegExp(String.raw`\b${COUNT}[- ]stor(?:e?y|ies)\b${upTo(5)}(?:${BUILDING})\b`, "i"),
];

const DEMOLITION = /\bdemoli(?:tion|sh(?:ing)?)\b/i;
const WHOLE_BUILDING_DEMOLITION = new RegExp(
  String.raw`\bdemoli(?:tion of|sh(?:ing)?)\b(?: \(?[\w&-]+\)?,?){0,8}? (?:buil\w+|dwellings?|houses?|warehouses?|church|factor(?:y|ies)|offices?|hotel|library)\b`,
  "i",
);
/** A wall, a room or a hut, or a building of which a part stays. */
const PARTIAL_DEMOLITION =
  /\bpart(?:s|ial|ially|ly)?\b|\bintern(?:al|ally)\b|\binterior\b|\bminor\b|\bnon[- ]|\balterations?\b|\bexcluding (?:the )?fa[cç]ade|\bfa[cç]ade retention|\b(?:hut|awning|canop(?:y|ies)|fence|annexe|feature|toilet|sanitary|amenities|sub-?station|sheds?|garage|bridge|fit[- ]?out|tenancy|club room|cladding)\b/i;
/** Later stages of the same job that put something back up. */
const BUILDING_WORKS = /\b(?:structure|slabs?|piling|fa[cç]ade|services|construct(?:ion)?|architectural)\b/i;

/** Nobody drives piles for an alteration. Often this is all that the permit for a tower says. */
const GROUNDWORKS = /\b(?:piling|piles|retention|bulk excavation|capping beams?)\b/i;
const CHANGE_TO_EXISTING = /\b(?:alteration|addition|extension|refurb|existing|upgrade|temporary)/i;

/** Whatever follows the demolition: "Demolition of Dwelling and Construction of Dual Occupancy". */
function afterDemolition(text: string) {
  if (!DEMOLITION.test(text)) return text;
  const start = text.search(/\b(?:construct|new )/i);
  return start < 0 ? "" : text.slice(start);
}

function describesNewBuilding(text: string) {
  const works = afterDemolition(text);
  return !WORK_ON_EXISTING.test(works) && !NOT_A_BUILDING.test(works) && NEW_BUILDING.some((pattern) => pattern.test(works));
}

const describesDemolition = (text: string) => WHOLE_BUILDING_DEMOLITION.test(text) && !PARTIAL_DEMOLITION.test(text);

const MAJOR_CONVERSION =
  /\bchange of use\b|\bconver(?:sion|t)\b|\bextensions?\b|\badditional (?:stor(?:e?y|ies)|levels?|floors?)\b|\bredevelopment\b/i;
const HOUSE = /\bdwelling\b/i;
const INSIDE_ONLY =
  /\bfit[- ]?out\b|\btenanc(?:y|ies)\b|\blevels? \d+|\bL\d+\b|\b(?:shop|suite|unit|apartment)s? \d+|\brooms?\b|\bsprinklers?\b|\bre-?cladding\b|\bfa[cç]ade redevelopment\b/i;

const describesConversion = (text: string) =>
  MAJOR_CONVERSION.test(text) && !INSIDE_ONLY.test(text) && !HOUSE.test(text);

/**
 * What a permit is for, from the descriptions of all its stages. Null for the
 * great majority: shop and office interiors, repairs and house extensions.
 */
export function kindOfWorks(descriptions: string[]): ProjectKind | null {
  if (descriptions.some(describesNewBuilding)) return "new_building";
  if (descriptions.some(describesDemolition)) {
    return descriptions.some((text) => !DEMOLITION.test(text) && BUILDING_WORKS.test(text)) ? "new_building" : "demolition";
  }
  return descriptions.some(describesConversion) ? "conversion" : null;
}

export const breaksGround = (descriptions: string[]) =>
  descriptions.some((text) => GROUNDWORKS.test(text) && !NOT_A_BUILDING.test(text)) &&
  !descriptions.some((text) => CHANGE_TO_EXISTING.test(text));

export const isForStudents = (text: string) => /\bstudents?\b/i.test(text);

const FLOORS = new RegExp(String.raw`\b(${COUNT})(?: \(\d+\))?[- ]stor(?:e?y|ies)\b`, "gi");

/** The highest number of storeys of what is being built. */
export function floorsIn(text: string) {
  const floors = [...afterDemolition(text).matchAll(FLOORS)].map(([, count]) => countOf(count));
  return floors.length > 0 ? Math.max(...floors) : undefined;
}

const HOMES = new RegExp(
  String.raw`\b(${COUNT})(?: \(\d+\))?,?(?! ?-?(?:stor|level|bed))(?: [\w-]+){0,3}? (?:townhouses|dwellings|apartments|units)\b`,
  "gi",
);
const ONE_HOME = new RegExp(String.raw`\b(?:construction of|construct|proposed)\b${upTo(6)}(?:dwelling|residence)\b`, "i");

/** The number of homes, when the text names exactly one number. */
export function homesIn(text: string) {
  const works = afterDemolition(text);
  if (/\bdual occupancy\b/i.test(works)) return 2;
  const counts = [...works.matchAll(HOMES)].map(([, count]) => countOf(count));
  if (counts.length > 0) return counts.length === 1 ? counts[0] : undefined;
  return ONE_HOME.test(works) ? 1 : undefined;
}
