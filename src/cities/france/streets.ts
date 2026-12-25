/** Permits shorten the words that street registers write out. */
const ABBREVIATIONS: Record<string, string> = {
  R: "RUE", AV: "AVENUE", AVE: "AVENUE", BD: "BOULEVARD", BLD: "BOULEVARD", BVD: "BOULEVARD", PL: "PLACE", IMP: "IMPASSE",
  CH: "CHEMIN", CHE: "CHEMIN", ALL: "ALLEE", SQ: "SQUARE", CRS: "COURS", RTE: "ROUTE", PAS: "PASSAGE", PASS: "PASSAGE",
  TRA: "TRAVERSE", TRAV: "TRAVERSE", TSE: "TRAVERSE", TSSE: "TRAVERSE", MTE: "MONTEE", RPT: "ROND POINT", QU: "QUAI",
  FG: "FAUBOURG", FBG: "FAUBOURG", ST: "SAINT", STE: "SAINTE", GAL: "GENERAL", GEN: "GENERAL", MAL: "MARECHAL",
  DR: "DOCTEUR", CDT: "COMMANDANT", CPT: "CAPITAINE", COL: "COLONEL", PDT: "PRESIDENT", PROF: "PROFESSEUR", LT: "LIEUTENANT",
  VC: "VOIE COMMUNALE", N: "NOTRE", // "N D DE LA GARDE"
};

const SMALL_WORDS = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "et", "en", "sur", "sous", "au", "aux", "à"]);

export const withoutAccents = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/œ/gi, "oe");

/** Compares equal for one street, however it was typed: "AV DU GAL LECLERC" and "Avenue du Général Leclerc". */
export const streetKey = (street: string) =>
  withoutAccents(street)
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter((word) => word && !SMALL_WORDS.has(word.toLowerCase()))
    .map((word) => ABBREVIATIONS[word] ?? word)
    .join(" ")
    .replace(/\bNOTRE D\b/, "NOTRE DAME");

/** Marseille describes its unnamed streets: "Voie sans nom michelet bd". Nobody would find or say such an address. */
export const isNamedStreet = (street: string) => !/^voie sans nom\b/i.test(street.trim());

/** "gisele" becomes "Gisele", but the middle of "Sambre-et-Meuse" stays small. */
const withCapital = (_: string, before: string, word: string) =>
  before + (before === "-" && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1));

/** Some registers forget capitals: "Rue paradis", "Boulevard de l'eglise". */
export const tidyStreet = (street: string) =>
  street
    .trim()
    // The best known street of Marseille has no "Voie" in its name.
    .replace(/^voie la canebiere$/i, "La Canebière")
    // "Allée docteur camille juge (ex bizet)"
    .replace(/ *\(.*$/, "")
    // Paris numbers its unnamed streets: "Voie GQ/13".
    .replace(/\b[a-z]{1,2}\/\d+$/i, (code) => code.toUpperCase())
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word, index) => {
      const [, article = "", rest] = word.match(/^([dl]['’])?(.*)$/i) ?? [];
      if (index > 0 && !article && SMALL_WORDS.has(word)) return word;
      return article + rest.replace(/(^|[-.])(\p{Ll}+)/gu, withCapital);
    })
    .join(" ");

/** Keeps the first street of "AV BEN GOURION / RUE D" and drops the estate behind "CH DE PALAMA LOTISSEME". */
export const firstStreet = (street: string) => street.split(/ ?\/| - |-(?=\d)| (?:ANGLE|LOTISS\w*|LOT)\b/)[0].trim();

export type HouseNumber = { number: number; suffix: string };

const SUFFIXES: Record<string, string> = { B: "bis", BI: "bis", T: "ter", TE: "ter", Q: "quater", QUA: "quater" };

/** Reads "0122", "136B", "74 BI" and the first number of "1 A 7" or "12-14". */
export function parseHouseNumber(text: string): HouseNumber | null {
  const [, digits, letters = ""] = text.trim().toUpperCase().match(/^0*(\d{1,4})(?!\d)(?:\s*(BIS|TER|QUATER|BI|TE|QUA|[A-Z])(?![A-Z]|\s*\d))?/) ?? [];
  return digits ? { number: Number(digits), suffix: SUFFIXES[letters] ?? (letters.length === 1 ? letters : letters.toLowerCase()) } : null;
}

/** Letters that Paris keeps in its records for doors without a number of their own. */
const RECORDS_ONLY = /^[PSUZ]$/;

/** "136 bis Rue de Grenelle" */
export const addressLine = ({ number, suffix }: HouseNumber, street: string) =>
  [number, RECORDS_ONLY.test(suffix) ? "" : suffix, tidyStreet(street)].filter(Boolean).join(" ");
