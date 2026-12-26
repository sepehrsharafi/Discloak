import { SEARCH_TIMEOUT } from "../shared/ask-again";
import { fetchSql, quoted, recordUrl } from "../shared/ckan";
import type { LinkedBuildings, Owner } from "../types";
import { linkedByName, ownerFrom } from "../united-states/owners";
import { tables } from "./open-data";

/** Parcel numbers have ten digits. Permits lose the zero in front. */
export const lotIdOf = (parcel?: string | null) =>
  parcel && /^\d{9,10}$/.test(parcel) ? parcel.padStart(10, "0") : undefined;

/** How the assessor marks a condominium as a whole, next to the apartments in it. */
const WHOLE_CONDOMINIUM = "CM";
/** Several owners, and no name for the whole. */
const SHARED = Symbol("shared");

/** As recorded. It may name a person, so it must stay on the server. */
async function recordedOwner(lotId: string) {
  if (lotIdOf(lotId) !== lotId) return undefined;
  const rows = await fetchSql<{ PID: string; OWNER: string | null; LU: string | null }>(
    "boston",
    `SELECT "PID","OWNER","LU" FROM "${tables.assessments}" WHERE "GIS_ID"=${quoted(lotId)} LIMIT 1000`,
    SEARCH_TIMEOUT,
  );
  if (rows.length === 0) return undefined;
  // Shops in a public building have entries of their own, with numbers that count on from it.
  const whole = rows.find(({ PID }) => PID === lotId) ?? rows.find(({ LU }) => LU === WHOLE_CONDOMINIUM);
  return whole ? { parcel: whole.PID, name: whole.OWNER ?? "" } : SHARED;
}

export async function fetchOwner(lotId: string): Promise<Owner | null> {
  const recorded = await recordedOwner(lotId);
  if (recorded === undefined) return null;
  if (recorded === SHARED) return { kind: "private", lotId };
  const columns = ["PID", "ST_NUM", "ST_NAME", "CITY", "LU_DESC", "OWNER"];
  return ownerFrom(recorded.name, lotId, recordUrl("boston", tables.assessments, { PID: recorded.parcel }, columns));
}

export async function fetchLinkedBuildings(lotId: string): Promise<LinkedBuildings | null> {
  const recorded = await recordedOwner(lotId);
  if (recorded === undefined || recorded === SHARED) return null;
  return linkedByName(recorded.name, lotId, "https://data.boston.gov/dataset/property-assessment", async (name) => {
    type Row = { lot: string; line: string; district: string | null; lat: string; lon: string };
    // The assessor's table has no locations. The list of addresses has them, for the same parcels.
    const rows = await fetchSql<Row>(
      "boston",
      `SELECT DISTINCT ON (a."GIS_ID") a."GIS_ID" AS lot, s."street_number" || ' ' || s."full_street_name" AS line, ` +
        `s."mailing_neighborhood" AS district, s."POINT_Y" AS lat, s."POINT_X" AS lon ` +
        `FROM "${tables.assessments}" a JOIN "${tables.addresses}" s ON s."map_par_id"=a."GIS_ID" WHERE a."OWNER"=${quoted(name)}`,
      30_000,
    );
    return rows.map(({ lot, line, district, lat, lon }) => ({
      lotId: lot, line, district: district ?? "Boston", lat: Number(lat), lon: Number(lon),
    }));
  });
}
