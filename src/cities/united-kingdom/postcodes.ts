import { inBatches } from "@/lib/in-turns";
import type { LatLon } from "../types";

/** Postcodes.io: the postcode directory of the Office for National Statistics as an open service. */
const POSTCODES = "https://api.postcodes.io/postcodes";
/** Neighborhood names for the census areas, by the House of Commons Library. */
const AREA_NAMES = "https://houseofcommonslibrary.github.io/msoanames/MSOA-Names-Latest2.csv";
const BATCH = 100;

export type Postcode = {
  postcode: string;
  admin_district: string;
  region: string | null;
  latitude: number | null;
  longitude: number | null;
  codes: { msoa21: string };
};

type Answer<Result> = { result: Result | null };

async function ask<Result>(path: string, body?: object) {
  const response = await fetch(`${POSTCODES}${path}`, {
    method: body ? "POST" : "GET",
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  // An unknown postcode is an answer too.
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Postcode search answered ${response.status}`);
  return ((await response.json()) as Answer<Result>).result;
}

/** Full postcodes that start with these letters: "SE1 2" gives "SE1 2AA" and so on. */
export const completePostcode = (start: string) =>
  ask<string[]>(`/${encodeURIComponent(start)}/autocomplete?limit=8`).then((found) => found ?? []);

export async function lookUpPostcodes(postcodes: string[]) {
  const answers = await inBatches(postcodes, BATCH, async (batch) =>
    (await ask<{ query: string; result: Postcode | null }[]>("", { postcodes: batch })) ?? [],
  );
  return new Map(answers.flatMap(({ query, result }) => (result ? [[query, result] as const] : [])));
}

/** The nearest postcode to each point, in the same order. */
export async function nearestPostcodes(points: LatLon[], radius: number) {
  const answers = await inBatches(points, BATCH, async (batch) => {
    const geolocations = batch.map(({ lat, lon }) => ({ latitude: lat, longitude: lon, radius, limit: 1 }));
    return (await ask<{ result: Postcode[] | null }[]>("", { geolocations })) ?? [];
  });
  if (answers.length !== points.length) throw new Error("Postcode search left some points out");
  return answers.map(({ result }) => result?.[0]);
}

/** "E02000813" is "Rotherhithe", "E02006988" is "South End & St Peter's Road". */
export async function downloadAreaNames() {
  const response = await fetch(AREA_NAMES, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Area names answered ${response.status}`);
  const rows = (await response.text()).matchAll(/^(E\d+),[^,]*,[^,]*,(?:"([^"]+)"|([^,]*)),/gm);
  return new Map([...rows].map(([, code, quoted, plain]) => [code, quoted ?? plain]));
}
