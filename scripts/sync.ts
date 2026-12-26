/**
 * Downloads the projects of every city and saves one JSON file per city.
 * With a DATABASE_URL it also saves them where the site reads them.
 * `npm run sync` does all of them, `npm run sync toronto paris` only those.
 * `npm run sync toronto -- --fewer` saves a city although it suddenly has far fewer projects than before.
 */
import { gzipSync } from "node:zlib";
import type { StoredProject } from "../src/cities/types";
import { CONNECTIONS, hasDatabase } from "../src/db";
import { checkComplete, saveProjects } from "../src/db/save";
import { forCities, saveData } from "./by-city";

const mayBeFewer = process.argv.includes("--fewer");

// No more at once than can also save at once.
await forCities(async ({ id }) => {
  // Every city keeps its download in the same place, so none has to be listed here.
  const { downloadProjects } = (await import(`../src/cities/${id}/projects.ts`)) as {
    downloadProjects: () => Promise<StoredProject[]>;
  };
  const projects = await downloadProjects();
  if (projects.length === 0) throw new Error("no projects came back, keeping the saved file");
  if (hasDatabase() && !mayBeFewer) await checkComplete(id, projects);

  const syncedAt = new Date().toISOString();
  const json = JSON.stringify({ syncedAt, projects });
  await saveData(id, json);
  if (hasDatabase()) await saveProjects(id, syncedAt, projects);
  return `${projects.length} projects, ${(gzipSync(json).length / 1024).toFixed(0)} KB compressed`;
}, CONNECTIONS);
