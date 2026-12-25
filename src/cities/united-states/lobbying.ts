import { capitalize } from "@/lib/text";
import { isPrivateClient, topicsOf } from "../new-york/lobbying";
import { displayName } from "../new-york/owners";

/** Words New York's lobbyists do not use in their names, but others do. None of them is a name people have. */
const ORGANIZATION = new RegExp(
  "\\b(?:acquisitions|advis[eo]rs?|advisory|advocacy|affiliates|affiliated|airlines?|airports?|america|architects?|architecture|associated|" +
    "beverage|brewery|brewing|brands|brothers|cafe|california|cannabis|capital|channel|chicago|clinics?|collective|colleges?|commons|" +
    "communications|communities|community|companies|constructors|consult\\w*|design|development|edison|education\\w*|energy|engineering|" +
    "entertainment|entitlements?|equity|estates|expedit\\w+|federation|foods?|foundation|gaming|government|group|heights|homes|hotels?|" +
    "illinois|indiana|industries|initiatives?|interests|labs?|landscapes|law|legal|leasing|llp|loan|lodging|logistics|los angeles|markets?|" +
    "media|midwest|mortgage|motors?|museum|music|organics|outdoor|parking|permanente|permits?|pharmac\\w+|planners|planning|plc|policy|" +
    "productions|projects|properties|public|railway|realtors|realty|relations|renewables|rental|resources|restaurants?|retail|scientific|" +
    "senior living|solar|sports|storage|stores?|studios?|sustainab\\w+|teachers|teamsters|technolog\\w+|theat(?:er|re)s?|therapy|towing|" +
    "transit|university|urbanism|usa|ventures|water|waterkeeper|wireless|works?|zoning)\\b|\\bL\\.?A\\.?(?= |$)|\\bCo\\.|\\d",
  "i",
);

/** Whether a client or a lobbyist may be a person, who is never named. Every doubt counts as one. */
export const isPerson = (name: string) => isPrivateClient(name) && !ORGANIZATION.test(name);

/** Law firms and the like that go by a few surnames, with nothing to show that they are firms. */
const FIRMS_OF_SURNAMES = /^(?:kindel gagan|reyes kurson|acosta ezgur|richards,? watson,? (?:& |and )?gershon|clark hill|[\w'-]+(?:,? [\w'-]+)? and [\w'-]+)$/i;

export const INDEPENDENT = "an independent lobbyist";

/** Whether a lobbyist works under a name of their own. */
export const isLonePerson = (firm: string) => isPerson(firm) && !firm.includes("&") && !FIRMS_OF_SURNAMES.test(firm.trim());

/** Names in capitals become readable. Others are written the way their owners like it. */
export const readableName = (name: string) => (/[a-z]/.test(name) ? name.trim() : displayName(name).replace(/\bDla\b/, "DLA"));

/** What the filings of these cities say in other words than New York's. */
const SAME_TOPICS: [RegExp, string][] = [
  [/\b(?:entitlements?|site plans?|subdivision|platting|land development|planned development)\b/gi, "land use"],
  [/\b(?:mixed[- ]use|high-?rise|(?:residential|commercial|hotel|office|multi-?family|industrial|retail|apartment|development) (?:projects?|building|development|property|tower)|single[- ]family|redevelopment|new development)\b|^\W*development\W*$/gi, "real estate"],
];

export const topicsIn = (texts: string[]) =>
  topicsOf(texts.map((text) => SAME_TOPICS.reduce((same, [pattern, topic]) => same.replace(pattern, ` ${topic} `), text)));

const MOST_SITES = 10;

/** A firm can name dozens of sites in one filing. */
export function shortList(sites: string[]) {
  const unique = [...new Map(sites.map((site) => [site.toLowerCase().replace(/\W+/g, " ").trim(), site])).values()];
  return unique.length <= MOST_SITES ? unique : [...unique.slice(0, MOST_SITES), `and ${unique.length - MOST_SITES} more`];
}

/** Most frequent first. */
export function byFrequency(items: string[]) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([item]) => item);
}

/** "Planning, City" and "Mayor, Office of" are written back to front. */
export function officeName(entry: string) {
  const [name, before] = entry.trim().split(/,\s*(?=(?:city|office of|department of)$)/i);
  const straight = before ? (/of$/i.test(before) ? `${before} the ${name}` : `${before} ${name}`) : name;
  return capitalize(straight.replace(/^office of the mayor$/i, "Mayor's Office").replace(/\s*\([^)]*\)\s*$/, ""));
}

export function groupBy<Item>(items: Item[], keyOf: (item: Item) => string) {
  const groups = new Map<string, Item[]>();
  for (const item of items) {
    const group = groups.get(keyOf(item));
    if (group) group.push(item);
    else groups.set(keyOf(item), [item]);
  }
  return groups;
}

/** One spelling per name, to compare. */
export const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
