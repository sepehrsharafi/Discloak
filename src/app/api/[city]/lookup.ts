import { findCity } from "@/cities";
import { getCitySource } from "@/cities/server";
import type { City, CitySource } from "@/cities/types";

const MAX_ADDRESS = 120;

export const problem = (status: number, error: string) => Response.json({ error }, { status });

/**
 * For what comes from our own database, which changes every two days. The host can
 * give the same answer to everyone for an hour, and meanwhile the database sleeps.
 */
export const FROM_DATABASE = { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400" };

/** A GET handler that reads a query, asks the city, and answers with JSON. Not every city has every kind of record. */
export function cityLookup<Query, Answer>(
  readQuery: (params: URLSearchParams) => Query | null,
  ask: (source: CitySource, query: Query, city: City) => Promise<Answer> | undefined,
  headers?: HeadersInit,
) {
  return async (request: Request, { params }: { params: Promise<{ city: string }> }) => {
    const { city: id } = await params;
    const [city, source] = [findCity(id), await getCitySource(id)];
    if (!city || !source) return problem(404, "Unknown city");
    const query = readQuery(new URL(request.url).searchParams);
    if (query === null) return problem(400, "Missing or invalid parameters");
    try {
      const answer = ask(source, query, city);
      return answer ? Response.json(await answer, { headers }) : problem(404, "This city has no such records");
    } catch (error) {
      console.error(error);
      return problem(502, "The records are not answering");
    }
  };
}

export function readLot(params: URLSearchParams) {
  const lot = params.get("lot");
  return lot && /^[\w.:-]{1,60}$/.test(lot) ? lot : null;
}

export function readQuery(params: URLSearchParams) {
  const query = params.get("q")?.trim();
  return query && query.length >= 3 && query.length <= MAX_ADDRESS ? query : null;
}

export function readAddress(params: URLSearchParams) {
  const address = params.get("address")?.trim();
  return address && address.length <= MAX_ADDRESS ? address : null;
}

export function readLocation(params: URLSearchParams) {
  const [lat, lon] = [params.get("lat"), params.get("lon")].map((value) => (value?.trim() ? Number(value) : NaN));
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
