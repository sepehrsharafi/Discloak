import path from "node:path";
import { query } from "@/db";
import type { Lobbying } from "../types";
import { joinList } from "@/lib/text";
import type { Registration } from "./registry";
import { normalizeAddress } from "./streets";

/** Written by `sync-lobbying.ts`. The registry has no interface to ask, only one large file. */
export const LOBBYING_FILE = path.join(process.cwd(), "data", "toronto-lobbying.json");

/** The registry cannot be linked to entry by entry, only searched. */
const REGISTRY_SEARCH =
  "https://www.toronto.ca/city-government/accountability-operations-customer-service/accountability-officers/" +
  "lobbyist-registrar/search-the-registry-register-as-a-lobbyist/search-the-lobbyist-registry/";

const MOST_TOPICS = 3;

function splitAddress(address: string) {
  const [, from, letter, to, street] =
    normalizeAddress(address.split(",")[0]).match(/^(\d+)([A-Z]?)(?:-(\d+)[A-Z]?)? (.+)$/) ?? [];
  return from ? { from: Number(from), to: Number(to ?? from), letter, street } : null;
}

/** What registrations are found by. */
export const streetsOf = ({ sites }: Pick<Registration, "sites">) => [
  ...new Set(sites.flatMap((site) => splitAddress(site)?.street ?? [])),
];

/** Whether a site is this address, or a row of house numbers that includes it on the same side of the street. */
export function coversAddress(site: string, address: string) {
  const [row, wanted] = [splitAddress(site), splitAddress(address)];
  if (!row || !wanted || row.street !== wanted.street) return false;
  if (row.from === wanted.from) return row.letter === wanted.letter || row.to > row.from;
  if (wanted.to > wanted.from && row.from === row.to) return coversAddress(address, site);
  return wanted.from > row.from && wanted.from <= row.to && (wanted.from - row.from) % 2 === 0;
}

/** Most frequent first. */
function byFrequency(items: string[]) {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([item]) => item);
}

const FILLER = /\b(?:the|inc|incorporated|ltd|limited|corp|corporation|llp|lp|company|group|companies|developments?|canada|of)\b/g;

/** "Mizrahi Developments" and "Mizrahi Development Group Inc" are one client. */
const nameKey = (name: string) => {
  const lower = name.toLowerCase().replace(/[.,]/g, "");
  return (lower.replace(FILLER, "").trim() || lower).replace(/\W+/g, " ");
};

/** One entry per client and firm, the most recent first. */
export function summarize(registrations: Registration[], address: string): Lobbying[] {
  const groups = new Map<string, Registration[]>();
  for (const registration of registrations) {
    if (!registration.sites.some((site) => coversAddress(site, address))) continue;
    const key = `${nameKey(registration.client)}|${nameKey(registration.firm)}`;
    groups.set(key, [...(groups.get(key) ?? []), registration]);
  }
  return [...groups.values()]
    .map((group): Lobbying => {
      const years = [...new Set(group.flatMap((entry) => entry.years))].sort();
      const topics = byFrequency(group.flatMap((entry) => entry.topics)).slice(0, MOST_TOPICS);
      const otherSites = group.flatMap((entry) => entry.sites).filter((site) => !coversAddress(site, address));
      return {
        client: group[0].client,
        firm: group[0].firm,
        // The registry lists who lobbied, not what it cost.
        years: years.map((year) => ({ year, paid: 0 })),
        totalPaid: 0,
        about: topics.length > 0 ? joinList(topics) : "city decisions",
        sites: [...new Set(otherSites)],
        officesContacted: byFrequency(group.flatMap((entry) => entry.offices)),
        matchedBy: "address",
        sourceUrl: REGISTRY_SEARCH,
      };
    })
    .sort((a, b) => b.years.at(-1)!.year - a.years.at(-1)!.year);
}

export async function findLobbying(address: string) {
  const street = splitAddress(address)?.street;
  if (!street) return [];
  const rows = await query<{ data: Registration }>("select data from lobbying where city = 'toronto' and $1 = any(streets)", [street]);
  return summarize(rows.map(({ data }) => data), address);
}
