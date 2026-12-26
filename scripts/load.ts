/** Puts every file in `data/` into the database, without downloading anything again. */
import { saveLobbying, saveOwners, savePhotos, saveProjects, saveStreets } from "../src/db/save";
import { forCities, readData } from "./by-city";

await forCities(async ({ id }) => {
  const [projects, photos, owners, lobbying, streets] = await Promise.all(
    ["", "-photos", "-owners", "-lobbying", "-streets"].map((kind) => readData(id + kind)),
  );
  if (projects) await saveProjects(id, projects.syncedAt, projects.projects);
  if (photos) await savePhotos(id, photos);
  if (owners) await saveOwners(id, owners);
  if (lobbying) await saveLobbying(id, lobbying.registrations);
  if (streets) await saveStreets(id, streets);
  const saved = Object.entries({ projects, photos, owners, lobbying, streets }).filter(([, value]) => value).map(([name]) => name);
  return saved.join(", ") || "nothing in data/ yet";
});
