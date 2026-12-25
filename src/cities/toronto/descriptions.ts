/** Reads floors and homes from the city's descriptions. Unclear texts give nothing. */

const ONES = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty".split(" ");
const WORD = `(?:(?:${TENS.join("|")})(?:[ -](?:${ONES.slice(0, 9).join("|")}))?|${ONES.toReversed().join("|")})`;

function toNumber(value: string) {
  if (/\d/.test(value)) return Number(value.replaceAll(",", ""));
  const [first, second] = value.toLowerCase().split(/[ -]/);
  const tens = TENS.indexOf(first);
  return tens < 0 ? ONES.indexOf(first) + 1 : (tens + 2) * 10 + ONES.indexOf(second) + 1;
}

const COUNT = `(?:\\d{1,3}|${WORD})`;
/** "38-storey", "six storey", "19, 15 and 23 storeys", "14 to 40 storeys" */
const STOREYS = new RegExp(
  `(?<![\\d.,/])\\b(${COUNT}(?:(?:\\s*(?:,|&|/|-)\\s*|\\s+)(?:and |to |or )?\\s*${COUNT})*)[\\s-]*(?:\\(\\d+\\)[\\s-]*)?(?:stor(?:e?y|ies|eys)|storys)\\b`,
  "gi",
);
const COUNTS = new RegExp(COUNT, "gi");
/** "3-storey podium", "2 storeys below grade": not the height of the building. */
const PART_OF_BUILDING =
  /^\W*(?:(?:of|rear|side|front|mixed-use|above|connecting) )*(?:podium|base\b|below|under-?ground|basement|parking|garage|addition|mechanical|atop|on top)/i;

const OLD = /\b(?:exist\w*|demoli\w*|retain\w*|remov\w*|former\w*|heritage|current\w*|previous\w*)\b/gi;
const NEW = /\b(?:new|into|creat\w*|replac\w*|construct\w*|propos\w*|erect\w*|develop\w*|permit|build)\b/gi;

const lastIndex = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].at(-1)?.index ?? -1;

/** Whether the words before say the number is about what stands there today. */
function isAboutOldBuilding(before: string) {
  const sentence = before.split(/[.;]\s/).at(-1)!;
  return lastIndex(sentence, OLD) > lastIndex(sentence, NEW);
}

const TALLEST = 110;

/** The tallest part, when several are named. */
export function readFloors(text: string) {
  const heights = [...text.matchAll(STOREYS)].flatMap((match) => {
    const after = text.slice(match.index + match[0].length, match.index + match[0].length + 40);
    if (PART_OF_BUILDING.test(after) || isAboutOldBuilding(text.slice(0, match.index))) return [];
    return match[1].match(COUNTS)!.map(toNumber);
  });
  const tallest = Math.max(0, ...heights);
  return tallest > 0 && tallest <= TALLEST ? tallest : undefined;
}

const HOME_KIND =
  "residential|dwelling|rental|purpose[- ]built|condominium|condo|apartment|stacked|back-to-back|townhouse|townhome|townhouse-style|seniors'?";
const HOMES = new RegExp(
  `(?<![\\d.,/-]|\\d )\\b(\\d{1,3}(?:,\\d{3})+|\\d{1,4}|${WORD})[\\s-]+(?:\\(\\d+\\)\\s+)?((?:(?:new|total|proposed|market|${HOME_KIND})\\s+)*)(units?|dwellings|suites|apartments|townhouses|townhomes)\\b`,
  "gi",
);
const RESIDENTIAL = /\b(?:residential|dwelling|apartment|condominium|townhouse)/i;

/** The total number of homes. When several numbers could be the total, none is given. */
export function readHomes(text: string) {
  const counts = [...text.matchAll(HOMES)].flatMap((match) => {
    const [, count, kind, noun] = match;
    const before = text.slice(0, match.index);
    const plain = /^(?:units?|suites)$/i.test(noun) && !new RegExp(HOME_KIND, "i").test(kind);
    if ((plain && !RESIDENTIAL.test(text)) || isAboutOldBuilding(before)) return [];
    return [{ homes: toNumber(count), isTotal: /\btotal\b/i.test(before.slice(-30) + kind) }];
  });
  const totals = counts.filter(({ isTotal }) => isTotal);
  const candidates = new Set((totals.length > 0 ? totals : counts).map(({ homes }) => homes));
  const [homes] = candidates;
  return candidates.size === 1 && homes > 0 ? homes : undefined;
}
