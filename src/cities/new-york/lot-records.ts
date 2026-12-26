import type { LatLon } from "../types";
import { distanceBetween } from "@/lib/geo";
import { inBatches } from "@/lib/in-turns";
import { fullStreet, splitLine } from "./addresses";
import { lotIdFromNumber } from "./lots";
import { datasets, DOWNLOAD, fetchRows, IDS_AT_ONCE } from "./socrata";
import { normalizeStreet } from "./streets";

/** What the city's land records say about one lot. */
export type LotRecord = Partial<LatLon> & { address?: string; floors?: number; homes?: number; squareFeet?: number };

type LotRow = {
  bbl: string;
  address?: string;
  latitude?: string;
  longitude?: string;
  numfloors?: string;
  unitsres?: string;
  lotarea?: string;
};

export async function fetchLotRecords(lotIds: string[]) {
  const rows = await inBatches(lotIds, IDS_AT_ONCE, (batch) =>
    fetchRows<LotRow>(datasets.lots, {
      select: "bbl,address,latitude,longitude,numfloors,unitsres,lotarea",
      where: `bbl in (${batch.join(",")})`,
    }, DOWNLOAD),
  );
  return new Map(
    rows.map((row): [string | undefined, LotRecord] => [
      lotIdFromNumber(row.bbl),
      {
        address: row.address,
        lat: Number(row.latitude) || undefined,
        lon: Number(row.longitude) || undefined,
        floors: Number(row.numfloors) || undefined,
        homes: Number(row.unitsres) || undefined,
        squareFeet: Number(row.lotarea) || undefined,
      },
    ]),
  );
}

const SQUARE_METERS_PER_SQUARE_FOOT = 0.092903;
/** Meters between a building and the middle of its lot that are normal, on top of the size of the lot itself. */
const NORMAL_DISTANCE = 200;

const streetOf = (line = "") => normalizeStreet(fullStreet(splitLine(line).street));

/**
 * Some filings are pinned kilometers away from their own lot. When the lot lies
 * on the street the filing names, the pin is wrong. Otherwise the lot number is.
 */
export function misplaced(filing: LatLon & { street: string }, lot: LotRecord | undefined): "pin" | "lot" | null {
  if (!lot?.lat || !lot.lon) return null;
  const side = Math.sqrt((lot.squareFeet ?? 0) * SQUARE_METERS_PER_SQUARE_FOOT);
  if (distanceBetween(filing, { lat: lot.lat, lon: lot.lon }) <= NORMAL_DISTANCE + 2 * side) return null;
  return streetOf(lot.address) === normalizeStreet(fullStreet(filing.street)) ? "pin" : "lot";
}
