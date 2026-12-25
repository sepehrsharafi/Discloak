/**
 * Boils the city's lobbyist registry down to what the site needs, in
 * `data/toronto-lobbying.json`. Run it now and then:
 * `npx tsx src/cities/toronto/sync-lobbying.ts`
 */
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { inflateRawSync } from "node:zlib";
import { close, hasDatabase } from "@/db";
import { loadKeys } from "@/db/keys";
import { createTables, saveLobbying } from "@/db/save";
import { portals } from "../canada-east/ckan";
import { request } from "../canada-east/request";
import { LOBBYING_FILE } from "./lobbying";
import { readRegistry } from "./registry";

const REGISTRY =
  `${portals.toronto}/dataset/6a87b8bf-f4df-4762-b5dc-bf393336687b` +
  "/resource/94c1fe59-7247-4b92-b213-950f71e04aff/download/lobbyactivity.zip";

const END_OF_DIRECTORY = 0x06054b50;

/** The text files in a zip archive, found through the directory at its end. */
function unzip(archive: Buffer) {
  let end = archive.length - 22;
  while (end >= 0 && archive.readUInt32LE(end) !== END_OF_DIRECTORY) end--;
  if (end < 0) throw new Error("The registry is not a zip file");
  const files: string[] = [];
  let entry = archive.readUInt32LE(end + 16);
  for (let count = archive.readUInt16LE(end + 10); count > 0; count--) {
    const size = archive.readUInt32LE(entry + 20);
    const header = archive.readUInt32LE(entry + 42);
    const start = header + 30 + archive.readUInt16LE(header + 26) + archive.readUInt16LE(header + 28);
    files.push(inflateRawSync(archive.subarray(start, start + size)).toString("utf8"));
    entry += 46 + archive.readUInt16LE(entry + 28) + archive.readUInt16LE(entry + 30) + archive.readUInt16LE(entry + 32);
  }
  return files;
}

async function sync() {
  loadKeys();
  const response = await request(REGISTRY, { timeout: 120_000 });
  const registrations = readRegistry(unzip(Buffer.from(await response.arrayBuffer())));
  if (registrations.length === 0) throw new Error("No registrations came back, keeping the saved file");

  await mkdir(path.dirname(LOBBYING_FILE), { recursive: true });
  await writeFile(`${LOBBYING_FILE}.tmp`, JSON.stringify({ syncedAt: new Date().toISOString(), registrations }));
  await rename(`${LOBBYING_FILE}.tmp`, LOBBYING_FILE);
  if (hasDatabase()) {
    await createTables();
    await saveLobbying("toronto", registrations);
    await close();
  }
  console.log(`toronto lobbying: ${registrations.length} recent registrations that name an address`);
}

sync().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
