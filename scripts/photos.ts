/**
 * Lists the buildings of a city that have both a street address and a photo on
 * Wikimedia Commons. `npm run photos` does every city, `npm run photos london`
 * only one. Once a month is plenty.
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { close, hasDatabase } from "../src/db";
import { loadKeys } from "../src/db/keys";
import { createTables, savePhotos } from "../src/db/save";
import { cities } from "../src/cities";
import { addressKey } from "../src/photos/address-key";
import { authorName, plainText } from "../src/photos/credit";
import type { KnownBuilding } from "../src/photos/known-buildings";
import { isRealPhoto } from "../src/photos/real-photo";
import { findAddresses } from "../src/cities/new-york/streets";

const HEADERS = { "User-Agent": "discloak-photo-list/1.0", Accept: "application/json" };
/** Degrees. Bigger tiles time out in dense cities. */
const TILE = 0.06;
const PAUSE = 500;
const LONGEST_PAUSE = 90_000;
/** Older photos often show a building that has changed since. */
const OLDEST_PHOTO = 2005;
const TITLES_PER_REQUEST = 50;

type Cell = { value: string };
type Row = Record<"item" | "type" | "coord" | "image", Cell> & Partial<Record<"label" | "address" | "street" | "number", Cell>>;
type Item = { lat: number; lon: number; file: string; keys: Set<string>; isBuilding: boolean };

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits as long as a busy service asks for, and a little longer each time when it does not say. */
const pauseAfter = (response: Response | null, attempt: number) =>
  Math.min(LONGEST_PAUSE, Math.max(Number(response?.headers.get("retry-after")) * 1_000 || 0, 3_000 * attempt));

async function askJson<Answer>(url: string, attempts = 6): Promise<Answer> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(45_000) }).catch(() => null);
    if (response?.ok) {
      const answer = await response.json();
      if (!answer.error) return answer;
    }
    if (attempt === attempts) throw new Error(`${new URL(url).host} answered ${response?.status ?? "nothing"}`);
    await wait(pauseAfter(response, attempt));
  }
}

async function sparql<Result>(query: string) {
  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`;
  return (await askJson<{ results: { bindings: Result[] } }>(url)).results.bindings;
}

/** Everything Wikidata counts as some kind of building, from "skyscraper" to "fire station". */
async function buildingTypes() {
  const rows = await sparql<{ type: Cell }>("SELECT ?type WHERE { ?type wdt:P279* wd:Q41176 }");
  return new Set(rows.map((row) => row.type.value));
}

const itemsInTile = (south: number, west: number) =>
  sparql<Row>(`SELECT ?item ?type ?coord ?image ?label ?address ?street ?number WHERE {
    SERVICE wikibase:box {
      ?item wdt:P625 ?coord.
      bd:serviceParam wikibase:cornerSouthWest "Point(${west} ${south})"^^geo:wktLiteral;
        wikibase:cornerNorthEast "Point(${west + TILE} ${south + TILE})"^^geo:wktLiteral.
    }
    ?item wdt:P18 ?image; wdt:P31 ?type.
    # Not what has been torn down or has closed for good.
    FILTER NOT EXISTS { ?item wdt:P576 ?gone }
    OPTIONAL { ?item wdt:P6375 ?address }
    OPTIONAL { ?item p:P669 [ ps:P669/rdfs:label ?street; pq:P670 ?number ]. FILTER(LANG(?street) IN ("en", "fr")) }
    OPTIONAL { ?item rdfs:label ?label. FILTER(LANG(?label) IN ("en", "fr")) }
  }`);

function collect(rows: Row[], types: Set<string>, items: Map<string, Item>) {
  for (const { item, type, coord, image, label, address, street, number } of rows) {
    const [lon, lat] = coord.value.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    const file = decodeURIComponent(image.value.split("/").at(-1)!);
    const known = items.get(item.value) ?? { lat, lon, file, keys: new Set<string>(), isBuilding: false };
    const spellings = [address?.value, label?.value, street && number && `${number.value} ${street.value}`];
    for (const spelling of spellings) {
      const key = spelling && addressKey(spelling);
      if (key) known.keys.add(key);
    }
    known.isBuilding ||= types.has(type.value);
    items.set(item.value, known);
  }
}

type FileInfo = {
  title: string;
  imageinfo?: {
    thumburl?: string;
    descriptionurl: string;
    mime: string;
    extmetadata?: Partial<Record<"Artist" | "Attribution" | "LicenseShortName" | "DateTimeOriginal", Cell>>;
  }[];
};

async function fileInfo(files: string[]) {
  const found = new Map<string, FileInfo>();
  for (let start = 0; start < files.length; start += TITLES_PER_REQUEST) {
    const titles = files.slice(start, start + TITLES_PER_REQUEST).map((file) => `File:${file}`);
    const query = new URLSearchParams({
      action: "query", format: "json", formatversion: "2", titles: titles.join("|"),
      prop: "imageinfo", iiprop: "url|mime|extmetadata", iiurlwidth: "960",
      iiextmetadatafilter: "Artist|Attribution|LicenseShortName|DateTimeOriginal",
    });
    const answer = await askJson<{ query: { pages: FileInfo[] } }>(`https://commons.wikimedia.org/w/api.php?${query}`);
    for (const page of answer.query.pages) found.set(page.title.replace(/^File:/, ""), page);
    await wait(PAUSE);
  }
  return found;
}

/** A photo named after another address was taken of that other building. */
function namesAnotherAddress(file: string, keys: Set<string>) {
  const named = findAddresses(file.replaceAll("_", " ")).map(addressKey);
  return named.length > 0 && !named.some((key) => key && keys.has(key));
}

function toBuilding({ lat, lon, file, keys }: Item, info: FileInfo | undefined): KnownBuilding | null {
  const image = info?.imageinfo?.[0];
  const { Artist, Attribution, LicenseShortName, DateTimeOriginal } = image?.extmetadata ?? {};
  const year = Number(plainText(DateTimeOriginal?.value).match(/\b(?:18|19|20)\d{2}\b/)?.[0]);
  if (!image?.thumburl || !LicenseShortName || !/^image\/(jpeg|png|webp)$/.test(image.mime)) return null;
  const author = authorName(Artist?.value, Attribution?.value);
  if (!(year >= OLDEST_PHOTO) || !isRealPhoto(file, author) || namesAnotherAddress(file, keys)) return null;
  return {
    lat, lon,
    keys: [...keys],
    src: image.thumburl,
    takenOn: String(year),
    credit: `${author} on Wikimedia Commons`,
    licence: LicenseShortName.value,
    pageUrl: image.descriptionurl,
  };
}

async function listPhotos(id: string, types: Set<string>) {
  const city = cities.find((candidate) => candidate.id === id);
  if (!city) throw new Error("unknown city");
  const { south, west, north, east } = city.bounds;
  const items = new Map<string, Item>();
  for (let lat = south; lat < north; lat += TILE) {
    for (let lon = west; lon < east; lon += TILE) {
      collect(await itemsInTile(Number(lat.toFixed(4)), Number(lon.toFixed(4))), types, items);
      await wait(PAUSE);
    }
  }
  const candidates = [...items.values()].filter((item) => item.isBuilding && item.keys.size > 0);
  const info = await fileInfo([...new Set(candidates.map((item) => item.file))]);
  const buildings = candidates.flatMap((item) => toBuilding(item, info.get(item.file.replaceAll("_", " "))) ?? []);
  if (buildings.length === 0) throw new Error("no photos came back, keeping the saved list");
  await writeFile(path.join(process.cwd(), "data", `${id}-photos.json`), JSON.stringify(buildings));
  if (hasDatabase()) await savePhotos(id, buildings);
  console.log(`${id}: ${items.size} photographed places, ${candidates.length} with an address, ${buildings.length} kept`);
}

loadKeys();
if (hasDatabase()) await createTables();
const chosen = process.argv.slice(2);
const types = await buildingTypes();
for (const id of chosen.length > 0 ? chosen : cities.map((city) => city.id)) {
  await listPhotos(id, types).catch((error: Error) => {
    console.error(`${id}: ${error.message}`);
    process.exitCode = 1;
  });
}
await close();
