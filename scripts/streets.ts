/**
 * Lists every street of a city from OpenStreetMap, so the search knows them all
 * and not only those with projects. `npm run streets` does every city, `npm run
 * streets london` only one. A few times a year is plenty.
 */
import type { City, LatLon, StoredProject } from "../src/cities/types";
import { hasDatabase, query } from "../src/db";
import { saveStreets } from "../src/db/save";
import { collectStreets, type Piece } from "../src/streets/collect-streets";
import { nameKey, readTyped } from "../src/streets/street-words";
import { toRow } from "../src/streets/street-store";
import { forCities, readData, saveData } from "./by-city";

/** Run by volunteers. The second one steps in when the first is busy. */
const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const ATTEMPTS = 6;
/** Before every question, and longer each time a server turns us down. Whoever asks too fast is shut out for a while. */
const PAUSE = 10_000;
/** Fewer than this means that the border was not found, or that the answer was cut off. */
const FEWEST = 150;

/** Streets that have addresses. Motorways and hiking trails do not. */
const KINDS = "^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|service|footway|road|busway)$";

/** Parts of buildings and crossings that the map names like streets. */
const NOT_A_STREET = /\b(?:entrance|exit|overpass|underpass|skywalk|skyway|pedestrian bridge|footbridge|crosswalk)\b/i;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function question({ name, osmBorder, examples, center, bounds: { south, west, north, east } }: City) {
  const { lat, lon } = examples[0] ?? center;
  const streets = `[highway~"${KINDS}"][name]`;
  // Washington is a state of sorts, but New York must not become one.
  const search = osmBorder === false
    ? `way${streets}(${south},${west},${north},${east});`
    : `is_in(${lat},${lon})->.here;area.here[boundary=administrative][admin_level~"^[${osmBorder ? 4 : 5}-8]$"][name~"^(${osmBorder ?? name})$"]->.city;way(area.city)${streets};`;
  return `[out:csv(::lat,::lon,name;false;"\\t")][timeout:170];${search}out center;`;
}

async function fetchPieces(city: City): Promise<Piece[]> {
  for (let attempt = 1; ; attempt++) {
    await wait(PAUSE * attempt);
    const response = await fetch(SERVERS[(attempt - 1) % SERVERS.length], {
      method: "POST",
      headers: { "User-Agent": "discloak-streets/1.0" },
      body: new URLSearchParams({ data: question(city) }),
      signal: AbortSignal.timeout(180_000),
    }).catch(() => null);
    const pieces = response?.ok ? readPieces(await response.text()) : [];
    if (pieces.length >= FEWEST) return pieces;
    if (attempt === ATTEMPTS) throw new Error(`OpenStreetMap answered ${response?.status ?? "nothing"} with ${pieces.length} streets`);
  }
}

const readPieces = (table: string): Piece[] =>
  table.split("\n").flatMap((line) => {
    const [lat, lon, name] = line.split("\t");
    return name?.trim() && !NOT_A_STREET.test(name) ? [{ lat: Number(lat), lon: Number(lon), name: name.trim() }] : [];
  });

/** The districts come from the projects, so without any there is nothing worth saving. */
async function projectsOf(city: City): Promise<StoredProject[]> {
  const projects = hasDatabase()
    ? (await query<{ data: StoredProject }>("select data from projects where city = $1", [city.id])).map(({ data }) => data)
    : ((await readData(city.id))?.projects ?? []);
  if (projects.length === 0) throw new Error(`no projects yet, run this first: npm run sync ${city.id}`);
  return projects;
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

await forCities(async (city) => {
  const projects = await projectsOf(city);
  const pieces = await fetchPieces(city);
  const rows = collectStreets([...pieces, ...newStreets(pieces, projects)], districtsOf(city, projects)).map(toRow);
  await saveData(`${city.id}-streets`, JSON.stringify(rows));
  if (hasDatabase()) await saveStreets(city.id, rows);
  return `${rows.length} streets out of ${pieces.length} pieces`;
});
