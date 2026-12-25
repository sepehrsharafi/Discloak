/**
 * Downloads the projects of every city and saves one JSON file per city.
 * With a DATABASE_URL it also saves them where the site reads them.
 * `npm run sync` does all of them, `npm run sync toronto paris` only those.
 */
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { cities } from "../src/cities";
import { close, hasDatabase } from "../src/db";
import { loadKeys } from "../src/db/keys";
import { createTables, saveProjects } from "../src/db/save";
import type { StoredProject } from "../src/cities/types";

const folder = path.join(process.cwd(), "data");

async function sync(city: string) {
  // Every city keeps its download in the same place, so none has to be listed here.
  const { downloadProjects } = (await import(`../src/cities/${city}/projects.ts`)) as {
    downloadProjects: () => Promise<StoredProject[]>;
  };
  const projects = await downloadProjects();
  if (projects.length === 0) throw new Error("no projects came back, keeping the saved file");

  const syncedAt = new Date().toISOString();
  const json = JSON.stringify({ syncedAt, projects });
  const file = path.join(folder, `${city}.json`);
  // Swap the file in one move, so a crash never leaves half of one behind.
  await writeFile(`${file}.tmp`, json);
  await rename(`${file}.tmp`, file);
  if (hasDatabase()) await saveProjects(city, syncedAt, projects);
  console.log(`${city}: ${projects.length} projects, ${(gzipSync(json).length / 1024).toFixed(0)} KB compressed`);
}

loadKeys();
await mkdir(folder, { recursive: true });
if (hasDatabase()) await createTables();
else console.warn("No DATABASE_URL, so this only updates the files in data/. The site will not see it.");
const chosen = process.argv.slice(2);
const ids = chosen.length > 0 ? chosen : cities.map((city) => city.id);
const results = await Promise.allSettled(ids.map(sync));

// One city that is down must not stop the others.
results.forEach((result, index) => {
  if (result.status === "rejected") {
    console.error(`${ids[index]}: ${result.reason}`);
    process.exitCode = 1;
  }
});
await close();
