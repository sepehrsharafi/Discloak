/** Puts every file in `data/` into the database, without downloading anything again. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { cities } from "../src/cities";
import { close } from "../src/db";
import { loadKeys } from "../src/db/keys";
import { createTables, saveLobbying, saveOwners, savePhotos, saveProjects, saveStreets } from "../src/db/save";

function read(name: string) {
  const file = path.join(process.cwd(), "data", `${name}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

loadKeys();
await createTables();
for (const { id } of cities) {
  const [projects, photos, owners, lobbying, streets] = [
    read(id), read(`${id}-photos`), read(`${id}-owners`), read(`${id}-lobbying`), read(`${id}-streets`),
  ];
  if (projects) await saveProjects(id, projects.syncedAt, projects.projects);
  if (photos) await savePhotos(id, photos);
  if (owners) await saveOwners(id, owners);
  if (lobbying) await saveLobbying(id, lobbying.registrations);
  if (streets) await saveStreets(id, streets);
  const saved = Object.entries({ projects, photos, owners, lobbying, streets }).filter(([, value]) => value).map(([name]) => name);
  console.log(`${id}: ${saved.join(", ") || "nothing in data/ yet"}`);
}
await close();
