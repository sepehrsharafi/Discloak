import { SEARCH_TIMEOUT } from "../shared/ask-again";
import type { LinkedBuildings, Owner } from "../types";
import { linkedByName, ownerFrom } from "../united-states/owners";
import { fetchSql, quoted } from "./open-data";

/** The city's account number for a property has nine digits. */
export const lotIdOf = (account?: string | null) => (account && /^\d{9}$/.test(account) ? account : undefined);

/** As recorded. It may name a person, so it must stay on the server. */
async function recordedOwner(lotId: string) {
  if (!lotIdOf(lotId)) return undefined;
  const [property] = await fetchSql<{ owner_1: string | null }>(
    `SELECT owner_1 FROM opa_properties_public WHERE parcel_number=${quoted(lotId)} LIMIT 1`,
    SEARCH_TIMEOUT,
  );
  return property && (property.owner_1 ?? "");
}

export async function fetchOwner(lotId: string): Promise<Owner | null> {
  const recorded = await recordedOwner(lotId);
  return recorded === undefined ? null : ownerFrom(recorded, lotId, `https://property.phila.gov/?p=${lotId}`);
}

export async function fetchLinkedBuildings(lotId: string): Promise<LinkedBuildings | null> {
  const recorded = await recordedOwner(lotId);
  if (recorded === undefined) return null;
  return linkedByName(recorded, lotId, "https://opendataphilly.org/datasets/philadelphia-properties-and-assessment-history/", async (name) => {
    type Row = { lotId: string; line: string; lat: number | null; lon: number | null };
    const rows = await fetchSql<Row>(
      `SELECT parcel_number AS "lotId", location AS line, ST_Y(the_geom) AS lat, ST_X(the_geom) AS lon FROM opa_properties_public WHERE owner_1=${quoted(name)}`,
      30_000,
    );
    return rows.map((row) => ({ ...row, district: "Philadelphia", lat: Number(row.lat), lon: Number(row.lon) }));
  });
}
