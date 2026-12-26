import { cacheLife } from "next/cache";
import { findCity } from ".";
import type { CitySource } from "./types";

/** Every city keeps its lookups in the same place, so none has to be listed here, and only the one that is asked gets loaded. */
const load = async (city: string) => ((await import(`./${city}/source`)) as { source: CitySource }).source;

type Lookup = Exclude<keyof CitySource, "projectSourceUrl">;

/**
 * Asks a city, and remembers the answer. A failed call throws, and a cached
 * function that throws stores nothing. So an outage is never remembered as
 * "nothing there".
 */
async function ask(city: string, what: Lookup, question: unknown) {
  "use cache";
  cacheLife("days");
  const lookup = (await load(city))[what] as (question: unknown) => Promise<unknown>;
  return lookup(question);
}

/** The live lookups of a city. They run on the server only. */
export async function getCitySource(id: string): Promise<CitySource | undefined> {
  if (!findCity(id)) return undefined;
  const source = await load(id);
  const lookups = Object.keys(source).filter((name): name is Lookup => name !== "projectSourceUrl");
  return { ...source, ...Object.fromEntries(lookups.map((what) => [what, (question: unknown) => ask(id, what, question)])) };
}
