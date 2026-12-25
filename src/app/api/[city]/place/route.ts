import { cityLookup, readLocation } from "../lookup";

export const GET = cityLookup(readLocation, (source, point) => source.placeAt(point));
