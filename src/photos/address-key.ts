export const SHORT_FORMS: Record<string, string> = {
  street: "st", saint: "st", avenue: "ave", av: "ave", road: "rd", place: "pl", boulevard: "blvd", bd: "blvd",
  drive: "dr", lane: "ln", court: "ct", square: "sq", terrace: "ter", parade: "pde", crescent: "cres",
  west: "w", east: "e", north: "n", south: "s", ouest: "w", est: "e", nord: "n", sud: "s",
  first: "1", second: "2", third: "3", fourth: "4", fifth: "5", sixth: "6", seventh: "7", eighth: "8",
  ninth: "9", tenth: "10", eleventh: "11", twelfth: "12",
};

/**
 * One spelling per street address, in English and French, so "1009 Fifth
 * Avenue" equals "1009 5th Ave". Null when there is no house number: without
 * one, an address says nothing about a single building.
 */
export function addressKey(address: string): string | null {
  const words = address
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    // "12, rue de Rivoli" is an address too, "12 Main St, Boston" ends at the comma.
    .replace(/^(\d+[a-z]?),\s*/, "$1 ")
    .split(",")[0]
    .replace(/['’.]/g, " ")
    .replace(/[^a-z0-9-]+/g, " ")
    .trim()
    // A British postcode: "11 Savile Row W1", "30 Snowsfields SE1 3SU".
    .replace(/ [a-z]{1,2}\d[a-z\d]?(?: \d[a-z]{2})?$/, "")
    .split(" ")
    .map((word, index) => (index > 0 ? word.replace(/^(\d+)(st|nd|rd|th|e)$/, "$1") : word))
    .map((word) => SHORT_FORMS[word] ?? word);
  // "18th Avenue" is a street without a number.
  return /^\d+(?!\d*(?:st|nd|rd|th)$)/.test(words[0]) && words.length > 1 ? words.join(" ") : null;
}
