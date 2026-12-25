import path from "node:path";
import { query } from "@/db";
import type { LinkedBuildings, Owner } from "../types";
import { districtName, isLotId, type Commune } from "./communes";

/** A parcel of an owner. Its address is only kept where there is another one to link to. */
export type OwnedLot = [lotId: string] | [lotId: string, address: string, lat: number, lon: number];
export type SavedOwner = { name: string; kind: "company" | "public_body"; lots: OwnedLot[] };

export const ownersFile = (commune: Commune) => path.join(process.cwd(), "data", `${commune.id}-owners.json`);

/** The list itself, for people to check. It is only published as a whole. */
const SOURCE_URL =
  "https://data.economie.gouv.fr/explore/dataset/fichiers-des-locaux-et-des-parcelles-des-personnes-morales/information/";

/** What `build-owners.ts` saves. Of private parcels only the number is kept. */
export type OwnersFile = { year: number; owners: SavedOwner[]; privateLots: string[] };

async function ownerIn(commune: Commune, lotId: string) {
  const [found] = await query<Partial<SavedOwner>>(
    `select o.name, o.kind, o.lots from lots l left join owners o on o.city = l.city and o.number = l.owner
     where l.city = $1 and l.lot_id = $2`,
    [commune.id, lotId],
  );
  return found;
}

/**
 * The list only holds land of companies, public bodies and shared buildings.
 * A parcel that is not in it may belong to a person or may just be missing, so
 * that is an unknown owner and not a private one.
 */
export async function findOwner(commune: Commune, lotId: string): Promise<Owner | null> {
  if (!isLotId(commune, lotId)) return null;
  const owner = await ownerIn(commune, lotId);
  if (!owner) return null;
  // Parcels without a name belong to people.
  return owner.name && owner.kind ? { kind: owner.kind, lotId, name: owner.name, sourceUrl: SOURCE_URL } : { kind: "private", lotId };
}

export async function findLinkedBuildings(commune: Commune, lotId: string): Promise<LinkedBuildings | null> {
  const owner = await ownerIn(commune, lotId);
  if (!owner?.lots) return null;
  const buildings = owner.lots.flatMap(([id, address, lat, lon]) => {
    const district = districtName(commune, id.slice(0, 5));
    return id !== lotId && address && lat && lon && district ? [{ lotId: id, address, lat, lon, district }] : [];
  });
  return { reason: "same_owner_name", buildings, sourceUrl: SOURCE_URL };
}
