const MINOR_WORDS = new Set(["of", "the", "and", "at", "on", "for"]);
const UPPERCASE_WORDS = new Set([
  "LLC", "LP", "LLP", "LLLP", "PLLC", "PC", "NYC", "NYS", "NY", "USA", "US",
  "HDFC", "MTA", "II", "III", "IV", "BSD", "HP", "LIRR", "USPS", "JFK", "FDR", "YMCA", "CUNY", "SUNY",
]);

/** "WEST 31ST STREET" becomes "West 31st Street". */
export function titleCase(text: string) {
  return text
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word, index) => {
      const bare = word.replace(/[^A-Za-z]/g, "").toUpperCase();
      if (UPPERCASE_WORDS.has(bare)) return word.toUpperCase();
      const lower = word.toLowerCase();
      if (index > 0 && MINOR_WORDS.has(lower)) return lower;
      if (/^\d/.test(word)) return lower;
      return lower.replace(/(^|[-/'(.&])([a-z])/g, (match, before, letter) =>
        // Keep the "s" in "Prince's" small.
        before === "'" && lower.endsWith("'s") ? match : before + letter.toUpperCase(),
      );
    })
    .join(" ");
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function slugify(text: string) {
  return text
    // "Côte-des-Neiges" becomes "cote-des-neiges".
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function joinList(items: string[]) {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}
