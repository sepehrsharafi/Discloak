import { cityLookup, readAddress, readLot } from "../lookup";

function readQuery(params: URLSearchParams) {
  const address = readAddress(params);
  // Some cities record lobbying, but not who owns which lot.
  return address ? { lotId: readLot(params) ?? undefined, address } : null;
}

export const GET = cityLookup(readQuery, (source, query) => source.lobbying?.(query));
