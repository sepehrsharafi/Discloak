/** What the scripts here share: going through the cities, and keeping files in `data/`. */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { cities, findCity } from "../src/cities";
import type { City } from "../src/cities/types";
import { close, hasDatabase } from "../src/db";
import { loadKeys } from "../src/db/keys";
import { createTables } from "../src/db/save";
import { inTurns } from "../src/lib/in-turns";

const folder = path.join(process.cwd(), "data");
const fileOf = (name: string) => path.join(folder, `${name}.json`);

export async function readData(name: string) {
  try {
    return JSON.parse(await readFile(fileOf(name), "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** Swaps the file in one move, so a crash never leaves half of one behind. */
export async function saveData(name: string, json: string) {
  await mkdir(folder, { recursive: true });
  await writeFile(`${fileOf(name)}.tmp`, json);
  await rename(`${fileOf(name)}.tmp`, fileOf(name));
}

/** Does the same for the cities named on the command line, or for all of them. What comes back is printed. */
export async function forCities(work: (city: City) => Promise<string>, atOnce = 1) {
  const named = process.argv.slice(2).filter((word) => !word.startsWith("--"));
  loadKeys();
  if (hasDatabase()) await createTables();
  else console.warn("No DATABASE_URL, so this only updates the files in data/. The site will not see it.");
  await inTurns(named.length > 0 ? named : cities.map(({ id }) => id), async (id) => {
    try {
      const city = findCity(id);
      if (!city) throw new Error("unknown city");
      console.log(`${id}: ${await work(city)}`);
    } catch (error) {
      // One city that is down must not stop the others.
      console.error(`${id}: ${error}`);
      process.exitCode = 1;
    }
  }, atOnce);
  await close();
}
