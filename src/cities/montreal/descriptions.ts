/** Reads the French descriptions on Montréal's permits. */

const NUMBERS = "un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize".split(" ");
const FLOORS = new RegExp(
  `(?<![\\d.,/])\\b(\\d{1,2}|une|${NUMBERS.toReversed().join("|")})\\s*(?:\\(\\d+\\)\\s*)?(?:nouveaux\\s+)?[ée]tages?\\b(?!\\s+(?:de |du )?(?:sous-sol|stationnement|souterrain))`,
  "gi",
);
/** Words that show a number is about an older building, or only an extra floor. */
const NOT_THIS_BUILDING = /(?:d[ée]moli\w*|existant\w*|ajout\w*|agrandi\w*|remplac\w*)[^.;]{0,60}$/i;
const TALLEST = 70;

/** The tallest part, when several are named. "2e étage" is one floor of a building, not its height. */
export function readFloors(text: string) {
  const floors = [...text.matchAll(FLOORS)]
    .filter((match) => !NOT_THIS_BUILDING.test(text.slice(0, match.index)))
    .map(([, count]) => (/\d/.test(count) ? Number(count) : Math.max(NUMBERS.indexOf(count.toLowerCase()), 0) + 1));
  const tallest = Math.max(0, ...floors);
  return tallest > 0 && tallest <= TALLEST ? tallest : undefined;
}

const IN_THE_YARD = /^(?:[A-Z]{2,5}\s*[:,-]+\s*)*(?:en|dans la|dans les|[àa] l'int[ée]rieur de la) cours?\b/i;
const SMALL_THING =
  /piscine|spa\b|d[ée]pendance|remise|accessoire|compl[ée]mentaire|pergola|\babris?\b|cabanon|gazebo|pavillon de jardin|atelier|\bserre\b|galerie|balcon|terrasse|garage|cl[ôo]ture|enceinte|stationnement|temporaire|r[ée]fection|num[ée]ro civique|conteneur|roulotte/i;
const MAIN_BUILDING =
  /unifamil|(?:du|tri|quadru|multi)plex|logements?\b|r[ée]sidentiel|habitation|\bmaison|commercial|industriel|h[ôo]tel|\b[ée]cole|bureaux|entrep[ôo]t|institutionnel|principal|[ée]tages\b|concessionnaire|\bcpe\b/i;

/** A shed, a pool or a garage rather than a building of its own. */
export const isSmallStructure = (text: string) =>
  IN_THE_YARD.test(text.trim()) || (SMALL_THING.test(text) && !MAIN_BUILDING.test(text));

/** Homes gained by an extension or a change of use, rather than counted in a building under repair. */
export const addsHomes = (text: string) =>
  /ajout|am[ée]nage|agrandi|conver|transformer|cr[ée]ation|cr[ée]er|nouveaux? logements?|constru/i.test(text) &&
  /logements?\b|\blogs?\b|unit[ée]s|habitation|chambres|r[ée]sidentiel/i.test(text);

export const isNewBuildingInstead = (text: string) => /construi\w* un (?:nouveau )?b[âa]timent|nouveau b[âa]timent/i.test(text);
