/**
 * Stitches the two aerial photos behind the start screen: the same piece of
 * the city in 1924 and in 2024. Run with `npm run hero` after changing the area.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { newYork } from "../src/cities/new-york";
import { heroArea } from "../src/features/start/hero-area";

const TILE = 256;
/** The first thing a visitor waits for, so every kilobyte counts. AVIF is half the size of WebP here. */
const sizes = [["", 2560, 42], ["-small", 1600, 44]] as const;
const folder = path.join(process.cwd(), "public", "hero");
const { zoom, column, row, columns, rows } = heroArea;

async function tile(template: string, x: number, y: number) {
  const url = template.replace("{z}", String(zoom)).replace("{x}", String(x)).replace("{y}", String(y));
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function stitch(year: number) {
  const photo = newYork.photoYears.find((candidate) => candidate.year === year);
  if (!photo) throw new Error(`No photos for ${year}`);

  const pieces = await Promise.all(
    Array.from({ length: columns * rows }, async (_, index) => {
      const [x, y] = [index % columns, Math.floor(index / columns)];
      return { input: await tile(photo.tileUrl, column + x, row + y), left: x * TILE, top: y * TILE };
    }),
  );
  const canvas = { width: columns * TILE, height: rows * TILE, channels: 3 as const, background: "#808080" };
  return sharp({ create: canvas }).composite(pieces).png().toBuffer();
}

await mkdir(folder, { recursive: true });
await Promise.all(
  [1924, 2024].map(async (year) => {
    const full = await stitch(year);
    const image = sharp(full);
    if (year === 1924) image.grayscale().normalise();
    for (const [name, width, quality] of sizes) {
      await image.clone().resize(width).avif({ quality, effort: 6 }).toFile(path.join(folder, `${year}${name}.avif`));
    }
    console.log(`${year}: done`);
  }),
);
