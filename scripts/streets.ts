/**
 * Lists every street of a city from OpenStreetMap, so the search knows them all
 * and not only those with projects. `npm run streets` does every city, `npm run
 * streets london` only one. A few times a year is plenty.
 */
import { existsSync, readFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { cities } from "../src/cities";
import type { City, LatLon, StoredProject } from "../src/cities/types";
import { close, hasDatabase } from "../src/db";
import { loadKeys } from "../src/db/keys";
import { createTables, saveStreets } from "../src/db/save";
import { collectStreets, type Piece } from "../src/streets/collect-streets";
import { nameKey, readTyped } from "../src/streets/street-words";
import { toRow } from "../src/streets/street-store";

/** Run by volunteers. The second one steps in when the first is busy. */
const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const ATTEMPTS = 6;
/** Between two cities, and longer each time a server turns us down. Whoever asks too fast is shut out for a while. */
const PAUSE = 10_000;
/** Fewer than this means that the border was not found, or that the answer was cut off. */
const FEWEST = 150;

/** What the map calls a city, where that is not its everyday name. Washington is a state of sorts, but New York must not become one. */
const BORDERS: Record<string, string> = {
  washington: "District of Columbia",
  montreal: "Montréal",
  london: "Greater London",
  bristol: "City of Bristol",
  nottingham: "City of Nottingham|Nottingham",
  melbourne: "City of Melbourne",
};
/** Many councils without a border around them all. */
const WITHOUT_BORDER = new Set(["sydney"]);

/** Streets that have addresses. Motorways and hiking trails do not. */
const KINDS = "^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|service|footway|road|busway)$";

/** Parts of buildings and crossings that the map names like streets. */
const NOT_A_STREET = /\b(?:entrance|exit|overpass|underpass|skywalk|skyway|pedestrian bridge|footbridge|crosswalk)\b/i;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function question({ id, name, examples, center, bounds: { south, west, north, east } }: City) {
  const { lat, lon } = examples[0] ?? center;
  const streets = `[highway~"${KINDS}"][name]`;
  const search = WITHOUT_BORDER.has(id)
    ? `way${streets}(${south},${west},${north},${east});`
    : `is_in(${lat},${lon})->.here;area.here[boundary=administrative][admin_level~"^[${id in BORDERS ? 4 : 5}-8]$"][name~"^(${BORDERS[id] ?? name})$"]->.city;way(area.city)${streets};`;
  return `[out:csv(::lat,::lon,name;false;"\\t")][timeout:170];${search}out center;`;
}

async function fetchPieces(city: City): Promise<Piece[]> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(SERVERS[(attempt - 1) % SERVERS.length], {
      method: "POST",
      headers: { "User-Agent": "discloak-streets/1.0" },
      body: new URLSearchParams({ data: question(city) }),
      signal: AbortSignal.timeout(180_000),
    }).catch(() => null);
    const pieces = response?.ok ? readPieces(await response.text()) : [];
    if (pieces.length >= FEWEST) return pieces;
    if (attempt === ATTEMPTS) throw new Error(`OpenStreetMap answered ${response?.status ?? "nothing"} with ${pieces.length} streets`);
    await wait(PAUSE * attempt);
  }
}

const readPieces = (table: string): Piece[] =>
  table.split("\n").flatMap((line) => {
    const [lat, lon, name] = line.split("\t");
    return name?.trim() && !NOT_A_STREET.test(name) ? [{ lat: Number(lat), lon: Number(lon), name: name.trim() }] : [];
  });

function projectsOf(city: City): StoredProject[] {
  const file = path.join(process.cwd(), "data", `${city.id}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).projects : [];
}

/** New homes stand on new streets, which the map gets to know later. */
function newStreets(pieces: Piece[], projects: StoredProject[]): Piece[] {
  const known = new Set(pieces.map(({ name }) => nameKey(name)));
  return projects.flatMap(({ address, lat, lon }) => {
    const [{ number, street }] = readTyped(address.split(",")[0]);
    return number && /^[\p{L}\d'’. -]+$/u.test(street) && !known.has(nameKey(street)) ? [{ name: street, lat, lon }] : [];
  });
}

/** What the nearest project says about the part of town. Only the city's own records use names people know. */
function districtsOf(city: City, projects: StoredProject[]) {
  if (new Set(projects.map(({ district }) => district)).size < 2) return () => projects[0]?.district || city.name;
  const narrower = Math.cos((city.center.lat * Math.PI) / 180);
  return ({ lat, lon }: LatLon) => {
    let nearest = { district: city.name, distance: Infinity };
    for (const project of projects) {
      const distance = (project.lat - lat) ** 2 + ((project.lon - lon) * narrower) ** 2;
      if (distance < nearest.distance && project.district) nearest = { district: project.district, distance };
    }
    return nearest.district;
  };
}

async function listStreets(id: string) {
  const city = cities.find((candidate) => candidate.id === id);
  if (!city) throw new Error("unknown city");
  const pieces = await fetchPieces(city);
  const projects = projectsOf(city);
  const rows = collectStreets([...pieces, ...newStreets(pieces, projects)], districtsOf(city, projects)).map(toRow);
  await writeFile(path.join(process.cwd(), "data", `${id}-streets.json`), JSON.stringify(rows));
  if (hasDatabase()) await saveStreets(id, rows);
  console.log(`${id}: ${rows.length} streets out of ${pieces.length} pieces`);
}

loadKeys();
if (hasDatabase()) await createTables();
const chosen = process.argv.slice(2);
for (const id of chosen.length > 0 ? chosen : cities.map((city) => city.id)) {
  await listStreets(id).catch((error: Error) => {
    console.error(`${id}: ${error.message}`);
    process.exitCode = 1;
  });
  await wait(PAUSE);
}
await close();
