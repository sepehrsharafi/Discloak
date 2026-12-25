/**
 * Makes everything the start screen shows: a few real projects per city with
 * their owner, and photos of the site long ago and today. The projects come
 * from `data/`, the owners from the running app. So first `npm run sync` and
 * `npm run dev`, then `npm run hero`, or `npm run hero paris` for one city.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { findCity } from "../src/cities";
import type { Owner, StoredProject } from "../src/cities/types";
import { PHOTO, SITE_SPOT, TALL_SHARE, TALL_START } from "../src/features/start/hero-area";
import type { Story } from "../src/features/start/stories";
import { site } from "../src/site.config";
import { outlineOf } from "./hero-lots";

/** The projects to tell about, by address and district: tall new buildings that are not finished yet. */
const TOLD: Record<string, [address: string, district: string][]> = {
  "new-york": [
    ["275 Atlantic Avenue", "Brooklyn"],
    ["175 Park Avenue", "Manhattan"],
    ["78 Pearl Street", "Manhattan"],
    ["50 Mollenhauer Drive", "Brooklyn"],
  ],
  "los-angeles": [["6381 West Hollywood Boulevard", "Los Angeles"], ["917 West Olympic Boulevard", "Los Angeles"]],
  "san-francisco": [["524 Howard Street", "San Francisco"], ["10 South Van Ness Avenue", "San Francisco"]],
  "san-diego": [["1160 9th Avenue", "San Diego"], ["501 West A Street", "San Diego"]],
  chicago: [["462 East North Water Street", "Chicago"], ["931 North Halsted Street", "Chicago"]],
  boston: [["840 Columbus Avenue", "Boston"], ["366-380 Stuart Street", "Boston"]],
  seattle: [["621 Stewart Street", "Seattle"], ["2033 4th Avenue", "Seattle"]],
  philadelphia: [["2012-14 Chestnut Street", "Philadelphia"], ["301 South 48th Street", "Philadelphia"]],
  washington: [["1999 I Street NW", "Washington"], ["2626 Pennsylvania Avenue NW", "Washington"]],
  austin: [["610 Davis Street", "Austin"], ["44 East Avenue", "Austin"]],
  dallas: [["3031 North Harwood Street", "Dallas"], ["1960 Hi Line Drive", "Dallas"]],
  nashville: [["605 Ewing Avenue", "Nashville"], ["1501 McGavock Street", "Nashville"]],
  toronto: [["7 Yonge Street", "Toronto"], ["1 Bloor Street West", "Toronto"]],
  vancouver: [["1060 Barclay Street", "Vancouver"], ["1290 Hornby Street", "Vancouver"]],
  paris: [["51 Avenue de France", "13e arrondissement"], ["190 Rue Lecourbe", "15e arrondissement"]],
  lyon: [["170 Cours Lafayette", "3e arrondissement"], ["3 Rue des Balançoires", "7e arrondissement"]],
  marseille: [["75 Rue de Lyon", "15e arrondissement"], ["42 Rue du 141 Ria", "3e arrondissement"]],
  sydney: [["196-204 Pitt Street", "Sydney"], ["8 Phillip Street", "Parramatta"]],
  melbourne: [["118 City Road", "Southbank"], ["332-346 La Trobe Street", "Melbourne"]],
};

const TILE = 256;
const ZOOM = 18;
const WORLD = 2 ** ZOOM * TILE;
/** Half the way around the equator, which is where the coordinates of web maps end. In meters. */
const HALF_WORLD = 20037508.342789;
/** The government's photos of the whole country, free for everyone. For cities without photos of their own. */
const UNITED_STATES =
  "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage" +
  "?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpg&f=image";
/** Photos from before this year show another city. Later ones look too much like today. */
const LONG_AGO = 1960;
/** The old photos of these cities have holes. */
const PATCHY = new Set(["washington"]);
/** The photos of these cities are good as they are. */
const NATURAL = new Set(["new-york"]);
/** The old photo only shows for a moment, and in one color. */
const versions = [
  { time: "now", suffix: "", width: 2560, quality: 46 },
  { time: "now", suffix: "-tall", width: 1120, quality: 46 },
  { time: "then", suffix: "", width: 1800, quality: 40 },
  { time: "then", suffix: "-tall", width: 900, quality: 40 },
] as const;
const AT_ONCE = 4;
const folder = path.join(process.cwd(), "public", "hero");
const storiesFile = path.join(process.cwd(), "src/features/start/stories.json");

type Corner = { left: number; top: number };

async function download(url: string, attempts = 3): Promise<Buffer | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    // Nothing there, such as open water.
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
  } catch (error) {
    if (attempts === 1) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return download(url, attempts - 1);
  }
}

/** Some servers draw any piece of the map at once. */
async function drawn(tileUrl: string, { left, top }: Corner) {
  const { width, height } = PHOTO;
  const meters = (pixels: number) => (pixels / WORLD) * 2 * HALF_WORLD - HALF_WORLD;
  const box = [meters(left), -meters(top + height), meters(left + width), -meters(top)].join(",");
  const image = await download(tileUrl.replace("{bbox-epsg-3857}", box).replace("256,256", `${width},${height}`));
  if (!image) throw new Error(`Nothing at ${tileUrl}`);
  return sharp(image).removeAlpha().png().toBuffer();
}

/** The others only have tiles, which have to be put together. */
async function stitched(tileUrl: string, { left, top }: Corner) {
  const { width, height } = PHOTO;
  const [column, row] = [Math.floor(left / TILE), Math.floor(top / TILE)];
  const [columns, rows] = [Math.ceil(width / TILE) + 1, Math.ceil(height / TILE) + 1];
  const tiles = await Promise.all(
    Array.from({ length: columns * rows }, async (_, index) => {
      const [x, y] = [index % columns, Math.floor(index / columns)];
      const url = tileUrl.replace("{z}", String(ZOOM)).replace("{x}", String(column + x)).replace("{y}", String(row + y));
      return { input: await download(url), left: x * TILE, top: y * TILE };
    }),
  );
  const pieces = tiles.flatMap(({ input, ...place }) => (input?.length ? [{ input, ...place }] : []));
  if (pieces.length < tiles.length / 2) throw new Error(`Half of the photo is missing at ${tileUrl}`);
  const canvas = { width: columns * TILE, height: rows * TILE, channels: 3 as const, background: "#5a6468" };
  const whole = await sharp({ create: canvas }).composite(pieces).png().toBuffer();
  return sharp(whole).extract({ left: left - column * TILE, top: top - row * TILE, width, height }).png().toBuffer();
}

const photograph = (tileUrl: string, corner: Corner) => (tileUrl.includes("{bbox") ? drawn : stitched)(tileUrl, corner);

/** Every city photographs in its own light. This takes most of a tint and any haze away, so they look alike. */
async function balanced(photo: Buffer) {
  const { channels } = await sharp(photo).stats();
  const means = channels.slice(0, 3).map(({ mean }) => mean);
  const gray = (means[0] + means[1] + means[2]) / 3;
  const gains = means.map((mean) => 1 + (gray / mean - 1) * 0.6);
  const even = await sharp(photo).removeAlpha().linear(gains, [0, 0, 0]).png().toBuffer();
  return sharp(even).normalise({ lower: 1, upper: 99 }).png().toBuffer();
}

async function makePhotos(cityId: string, corner: Corner, name: string) {
  const { photoYears } = findCity(cityId)!;
  const taken = await photograph(photoYears.at(-1)?.tileUrl ?? UNITED_STATES, corner);
  const now = NATURAL.has(cityId) ? taken : await balanced(taken);
  const [oldest] = photoYears;
  const past = oldest?.year < LONG_AGO && !PATCHY.has(cityId) ? await photograph(oldest.tileUrl, corner) : now;
  const then = await sharp(past).grayscale().normalise().toBuffer();
  const tall = {
    left: Math.round(PHOTO.width * TALL_START), top: 0,
    width: Math.round(PHOTO.width * TALL_SHARE), height: PHOTO.height,
  };
  await Promise.all(
    versions.map(({ time, suffix, width, quality }) => {
      const photo = sharp({ now, then }[time]);
      return (suffix ? photo.extract(tall) : photo)
        .resize(width)
        .sharpen({ sigma: 0.7 })
        .avif({ quality, effort: 4 })
        .toFile(path.join(folder, `${name}-${time}${suffix}.avif`));
    }),
  );
}

async function ownerOf(cityId: string, lotId?: string) {
  if (!lotId || !findCity(cityId)!.supports.owners) return undefined;
  // Tries again by itself, since the records of a city do not always answer.
  const answer = await download(`${site.url}/api/${cityId}/owner?lot=${lotId}`);
  const owner: Owner | null = answer && JSON.parse(answer.toString());
  return owner && owner.kind !== "private" ? owner.name : undefined;
}

async function tell(cityId: string, [address, district]: [string, string], index: number): Promise<Story> {
  const { projects }: { projects: StoredProject[] } = JSON.parse(await readFile(path.join(process.cwd(), "data", `${cityId}.json`), "utf8"));
  const project = projects.find(
    (candidate) =>
      candidate.address === address && candidate.district === district &&
      candidate.kind === "new_building" && candidate.stage !== "finished" && candidate.floors,
  );
  if (!project) throw new Error(`${address}, ${cityId} is not a project to tell about any more`);

  const { lat, lon, lotId } = project;
  const rings = (await outlineOf(cityId, project, lotId)).map((ring) =>
    ring.map(([x, y]) => [
      ((x + 180) / 360) * WORLD,
      ((1 - Math.asinh(Math.tan((y * Math.PI) / 180)) / Math.PI) / 2) * WORLD,
    ]),
  );
  const middleOf = (axis: number) => {
    const along = rings.flat().map((corner) => corner[axis]);
    return (Math.min(...along) + Math.max(...along)) / 2;
  };
  const corner = {
    left: Math.round(middleOf(0) - PHOTO.width * SITE_SPOT.x),
    top: Math.round(middleOf(1) - PHOTO.height * SITE_SPOT.y),
  };
  const name = `${cityId}-${index + 1}`;
  const [owner] = await Promise.all([ownerOf(cityId, lotId), makePhotos(cityId, corner, name)]);
  const lot = rings.map((ring) =>
    ring.map(([x, y]) => [(x - corner.left) / PHOTO.width, (y - corner.top) / PHOTO.height].map((share) => Number(share.toFixed(5)))),
  );
  console.log(`${cityId}: ${project.floors} floors at ${address}${owner ? `, ${owner}` : ""}`);
  return { place: { label: address, district, lat, lon, lotId }, floors: project.floors!, owner, photos: `/hero/${name}`, lot };
}

await mkdir(folder, { recursive: true });
const wanted = process.argv.slice(2);
const queue = Object.keys(TOLD)
  .filter((cityId) => wanted.length === 0 || wanted.includes(cityId))
  .flatMap((cityId) => TOLD[cityId].map((told, index) => ({ cityId, told, index })));
const made: Record<string, Story[]> = {};
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const { cityId, told, index } = next;
      try {
        (made[cityId] ??= [])[index] = await tell(cityId, told, index);
      } catch (error) {
        // One that fails does not hold up the others.
        console.error(`${cityId}: ${(error as Error).message}`);
      }
    }
  }),
);

const before: Record<string, Story[]> = JSON.parse(await readFile(storiesFile, "utf8"));
const after = Object.keys(TOLD).flatMap((cityId) => {
  // Those that failed leave a gap. Where all of them did, the last ones stay.
  const stories = made[cityId]?.filter(Boolean) ?? [];
  const kept = stories.length > 0 ? stories : before[cityId];
  return kept ? [[cityId, kept]] : [];
});
await writeFile(storiesFile, `${JSON.stringify(Object.fromEntries(after))}\n`);
