import { floorsIn as tallestIn, withDigits } from "../canada-west/descriptions";

/** "ONE HUNDRED FIFTY-FIVE (155)" is 155. */
const WRITTEN_TWICE =
  /\b(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fou?rty|fifty|sixty|seventy|eighty|ninety|hundred|and)[\s-]*)+\((\d+)\)/gi;
const TEENS = ["thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const readable = (description: string) =>
  withDigits(description.replace(WRITTEN_TWICE, "$1")).replace(
    new RegExp(`\\b(?:${TEENS.join("|")})(?=[- ](?!(?:one|two|three|four|five|six|seven|eight|nine|\\d)\\b))`, "gi"),
    (word) => String(13 + TEENS.indexOf(word.toLowerCase())),
  );

export const floorsIn = (description: string) => tallestIn(readable(description));

const HOME_WORD =
  "new|total|residential|dwelling|rental|apartment|affordable|condo(?:minium)?|townhouse|townhome|multi-?family|" +
  "mixed-income|market-rate|detached|standard|efficiency|studio|homeownership|income-restricted|senior|housing";
/** "31 total units", "(7) townhouse units", "3 D.U.", "116-unit". Units of anything else are not counted. */
const HOMES = new RegExp(
  `(?<![\\d.,#$-]|\\d/)(\\d{1,3}(?:,\\d{3})|\\d{1,4})\\)?[\\s-]*(?:(?:${HOME_WORD})[\\s,-]+){0,4}` +
    "(?:units?|apartments?|dwellings?|townhomes?|townhouses?|condominiums?|condos|homes|(?:[asm]d|d\\.?)u\\.?s?)(?![a-z])(?! (?:of|each)\\b)",
  "gi",
);
const EXISTING = /\b(?:existing|\(e\)|exist\.?|demolish\w*|demolition of|from|originally)(?: an?| the)? *\(?$/i;
/** "19 units, 2 units for very low income": the second number is part of the first. */
const SHARE = /^[\s,]*(?:(?:for|of|at|as|will be|are|is|to be) )*(?:set aside|extremely|very low|low[\s-]+income|moderate|restricted)/i;
const FAMILIES = /(?<![\d/])(\d{1,2})[\s-]+family\b/i;
const ONE_FAMILY = /\b(?:single|one)[\s-]*(?:family|dwelling)\b|\bS(?:F[DR]|DU)\b/i;

/** Laws, plots and doors have numbers too: "PER SB 684", "LOT 12", "UNIT 6". */
const REFERENCE = /\b(?:SB|AB|ED|BCC?|code|section|tract|lots?|lt|sq|square|parcel|case|unit|apt|bldg|phase|ph)[\s#:.-]*\d+/gi;
/** Chicago counts its smallest apartments apart. */
const TWO_SORTS = /\b(\d+) (?:standard )?(efficiency|dwelling) units?,? (?:&|and|\+) (\d+) (?:standard )?(?!\2)(?:efficiency|dwelling) units?\b/gi;

/** How many homes a building will have. Only when the text leaves no doubt: one number, or a total with its parts. */
export function homesIn(description: string) {
  const text = readable(description)
    .replace(REFERENCE, " ")
    .replace(TWO_SORTS, (_, some: string, _sort: string, others: string) => `${Number(some) + Number(others)} units`);
  const counted = [...text.matchAll(HOMES)].filter((match) => {
    const [before, after] = [text.slice(0, match.index), text.slice(match.index + match[0].length)];
    return !EXISTING.test(before) && !/= *$/.test(before) && !SHARE.test(after);
  });
  const whole = counted.filter(([words]) => !/affordable/i.test(words));
  const found = whole.length > 0 ? whole : counted;
  const numbers = found
    .map((match) => Number(match[1].replace(",", "")))
    .filter((number) => number > 0);
  if (numbers.length === 0) {
    const families = Number(text.match(FAMILIES)?.[1]);
    return families > 0 ? families : ONE_FAMILY.test(text) ? 1 : undefined;
  }
  const most = Math.max(...numbers);
  // "(1) SDU and (1) ADU" are not one home.
  if (most === 1 && new Set(found.map(([words]) => words.toLowerCase())).size > 1) return undefined;
  const parts = [...new Set(numbers)].filter((number) => number !== most);
  return parts.length === 0 || parts.reduce((sum, number) => sum + number, 0) === most ? most : undefined;
}
