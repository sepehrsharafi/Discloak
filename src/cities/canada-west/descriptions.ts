const NUMBER_WORDS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
];
/** "six", and "six (6)", which would otherwise count as two numbers. */
const NUMBER_WORD = new RegExp(`\\b(${NUMBER_WORDS.join("|")})\\b(?:\\s*\\(\\d+\\))?`, "gi");

export const withDigits = (description: string) =>
  description.replace(NUMBER_WORD, (_, word: string) => String(NUMBER_WORDS.indexOf(word.toLowerCase())));

/** "6-storey" and "3 Story", but not "1 ½ storey", "6-storey podium" or "4 storeys of below grade parking". */
const STOREYS =
  /(?<![\d.,/½-])(\d{1,2})(?:\.0)?[\s-]*(?:storeys?|stor(?:y|ies))\b(?![\s-]*(?:podium|addition|of parking|(?:of )?(?:below|underground|parkade)))/gi;

/** The tallest one mentioned. Nothing in these three cities comes near 90 floors. */
export function floorsIn(description: string) {
  const heights = [...withDigits(description).matchAll(STOREYS)].map((match) => Number(match[1]));
  const tallest = Math.max(0, ...heights);
  return tallest > 0 && tallest < 90 ? tallest : undefined;
}

/** A number, at most five plain words, and "units". What the words say decides if these are homes. */
const UNITS = /(?<![\d.,#$/-])(\d{1,4})[\s-]+((?:[a-z'&-]+[\s-]+){0,5}?)(units?|suites?|dwellings?)\b([\s-]+[a-z-]+)?/gi;
const HOMES = /\b(?:residential|housing|dwellings?|rental|market|strata|townhouse|townhome|apartment|condo\w*|multi\w*)\b/i;
const NOT_HOMES =
  /\b(?:retail|commercial|crus?|shops?|office|industrial|manufacturing|storage|guest|lock|parking|hotel|stor(?:e?ys?|ies)|levels?|family|secondary|buildings?|pumps?|existing)\b/i;

const STATED_TOTAL = /\btotal (?:number of )?dwelling units?\s*[=:]\s*(\d+)/i;

const sum = (numbers: number[]) => numbers.reduce((total, number) => total + number, 0);

/** Only when the text leaves no doubt: one number, or a total with all of its parts. */
export function homesIn(description: string) {
  const stated = Number(description.match(STATED_TOTAL)?.[1]);
  if (stated > 0) return stated;
  const numbers = [...withDigits(description).matchAll(UNITS)]
    .filter(([, , words, noun, next = ""]) => !NOT_HOMES.test(words) && HOMES.test(`${words} ${noun} ${next}`))
    .map((match) => Number(match[1]))
    .filter((number) => number > 0);

  const [only] = numbers;
  if (new Set(numbers).size <= 1) return only;
  const most = Math.max(...numbers);
  const parts = numbers.filter((number) => number !== most);
  const isTotal = [parts, [...new Set(parts)]].some((candidates) => sum(candidates) === most);
  return isTotal ? most : undefined;
}
