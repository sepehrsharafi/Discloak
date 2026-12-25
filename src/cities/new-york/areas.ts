/** Neighborhood names with a hyphen of their own. */
const HYPHENATED = ["Bedford-Stuyvesant", "Co-op City"];

/**
 * The city joins several neighborhoods into one name, such as
 * "Downtown Brooklyn-DUMBO-Boerum Hill". This gives them back one by one.
 */
export function splitArea(area: string) {
  const own = HYPHENATED.find((name) => area.startsWith(name));
  if (!own) return area.split("-");
  const rest = area.slice(own.length);
  // "Bedford-Stuyvesant (West)" keeps its suffix, "X-Y" starts a new name.
  if (rest.startsWith("-")) return [own, ...rest.slice(1).split("-")];
  return [own + rest];
}
