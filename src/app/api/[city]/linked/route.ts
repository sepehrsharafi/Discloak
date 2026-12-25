import { cityLookup, readLot } from "../lookup";

export const GET = cityLookup(readLot, (source, lotId) => source.linkedBuildings?.(lotId));
