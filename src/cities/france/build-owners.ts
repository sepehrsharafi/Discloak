/**
 * Saves who owns each parcel in Paris, Lyon and Marseille, as far as it is a
 * company or a public body. The tax office publishes a new list every autumn:
 *
 *   npx tsx src/cities/france/build-owners.ts
 *   npx tsx src/cities/france/build-owners.ts paris
 */
import { rename, writeFile } from "node:fs/promises";
import { gzipSync, inflateRawSync } from "node:zlib";
import { close, hasDatabase } from "@/db";
import { loadKeys } from "@/db/keys";
import { createTables, saveOwners } from "@/db/save";
import { roundedPoint } from "../records";
import { labelOf } from "./addresses";
import { communes, districtName, lotIdFromParts, type Commune } from "./communes";
import { download, downloadJson } from "./download";
import { addressOnLot, downloadGazetteer, type Gazetteer } from "./gazetteer";
import { classifyRight, displayName, isPrivatelyOwned, ownerOf, type Right } from "./owner-names";
import { ownersFile, type OwnedLot, type OwnersFile, type SavedOwner } from "./owners";

const DATASET =
  "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/fichiers-des-locaux-et-des-parcelles-des-personnes-morales";

/** The archives hold every department and weigh 150 MB, so only the needed file is taken out. */
type ArchivedFile = { url: string; name: string; start: number; size: number };

async function readBytes(url: string, from: number, to: number) {
  return Buffer.from(await (await download(url, { Range: `bytes=${from}-${to}` })).arrayBuffer());
}

/** The table of contents stands at the end of a zip file. */
async function listArchive(url: string): Promise<ArchivedFile[]> {
  const length = Number((await fetch(url, { method: "HEAD" })).headers.get("content-length"));
  const tailStart = Math.max(0, length - 65_557);
  const tail = await readBytes(url, tailStart, length - 1);
  const end = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  const files: ArchivedFile[] = [];
  let at = tail.readUInt32LE(end + 16) - tailStart;
  for (let left = tail.readUInt16LE(end + 10); left > 0; left--) {
    const nameEnd = at + 46 + tail.readUInt16LE(at + 28);
    files.push({
      url,
      name: tail.toString("latin1", at + 46, nameEnd),
      start: tail.readUInt32LE(at + 42),
      size: tail.readUInt32LE(at + 20),
    });
    at = nameEnd + tail.readUInt16LE(at + 30) + tail.readUInt16LE(at + 32);
  }
  return files;
}

async function unpack({ url, start, size }: ArchivedFile) {
  // The short header in front of the file repeats its name and some extras.
  const bytes = await readBytes(url, start, start + size + 1024);
  const from = 30 + bytes.readUInt16LE(26) + bytes.readUInt16LE(28);
  return inflateRawSync(bytes.subarray(from, from + size)).toString("utf8");
}

/** The newest list of parcels for a department. Files are called "PM_26_NB_750.csv". */
async function downloadRights(commune: Commune) {
  const { attachments } = await downloadJson<{ attachments: { href: string; metas: { title: string } }[] }>(`${DATASET}/attachments`);
  const yearOf = (title: string) => Number(title.match(/situation (\d{4})/)?.[1] ?? 0);
  const archives = attachments.filter(({ metas }) => /parcelles.*\.zip$/i.test(metas.title));
  const newest = Math.max(...archives.map(({ metas }) => yearOf(metas.title)));
  for (const { href } of archives.filter(({ metas }) => yearOf(metas.title) === newest)) {
    const file = (await listArchive(href)).find(({ name }) => name.endsWith(`_NB_${commune.department}0.csv`));
    if (file) return { year: newest, text: await unpack(file) };
  }
  throw new Error(`No parcels of ${commune.name} in the ${newest} list`);
}

/** Columns are read by place, because their names change a little every year. */
export function readRights(commune: Commune, text: string) {
  const lots = new Map<string, Right[]>();
  for (const line of text.split(/\r?\n/).slice(1)) {
    const cells = line.split(";").map((cell) => cell.trim());
    const district = cells[0] + cells[2];
    if (!districtName(commune, district)) continue;
    const lotId = lotIdFromParts(district, (cells[4] || "0").padStart(3, "0"), cells[5], cells[6]);
    if (!lotId) continue;
    const right = { right: cells[17], number: cells[19] || cells[18], form: cells[21], name: cells[23] };
    lots.set(lotId, [...(lots.get(lotId) ?? []), right]);
  }
  return lots;
}

function placeLot(gazetteer: Gazetteer, lotId: string): OwnedLot {
  const address = addressOnLot(gazetteer, lotId);
  if (!address) return [lotId];
  const { lat, lon } = roundedPoint(address.lat, address.lon);
  return [lotId, labelOf(address), lat, lon];
}

async function build(commune: Commune) {
  const [{ year, text }, gazetteer] = await Promise.all([downloadRights(commune), downloadGazetteer(commune)]);
  const owners = new Map<string, { right: Right; lots: string[] }>();
  const privateLots: string[] = [];
  for (const [lotId, rights] of readRights(commune, text)) {
    // Parcels that were split or joined since the list was made are gone from the land registry.
    if (!gazetteer.parcels.has(lotId)) continue;
    if (isPrivatelyOwned(rights)) privateLots.push(lotId);
    const right = ownerOf(rights);
    if (!right) continue;
    const owner = owners.get(right.number) ?? { right, lots: [] };
    owners.set(right.number, owner);
    owner.lots.push(lotId);
  }
  const saved = [...owners.values()].flatMap(({ right, lots }): SavedOwner[] => {
    const kind = classifyRight(right);
    if (kind === "private") return [];
    return [{ name: displayName(right), kind, lots: lots.length > 1 ? lots.map((lotId) => placeLot(gazetteer, lotId)) : [[lots[0]]] }];
  });

  const content: OwnersFile = { year, owners: saved, privateLots };
  const json = JSON.stringify(content);
  const file = ownersFile(commune);
  await writeFile(`${file}.tmp`, json);
  await rename(`${file}.tmp`, file);
  if (hasDatabase()) await saveOwners(commune.id, content);
  const lotCount = saved.reduce((sum, owner) => sum + owner.lots.length, 0);
  console.log(
    `${commune.id}: ${lotCount} parcels of ${saved.length} owners, ${privateLots.length} private ones, list of ${year}, ${Math.round(gzipSync(json).length / 1024)} KB compressed`,
  );
}

const isKnown = (id: string): id is Commune["id"] => id in communes;

if (process.argv[1]?.endsWith("build-owners.ts")) {
  loadKeys();
  if (hasDatabase()) await createTables();
  const chosen = process.argv.slice(2).filter(isKnown);
  // One after the other, because each city needs all its parcels in memory.
  for (const id of chosen.length > 0 ? chosen : Object.values(communes).map((commune) => commune.id)) await build(communes[id]);
  await close();
}
