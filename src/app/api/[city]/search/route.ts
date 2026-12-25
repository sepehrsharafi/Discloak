import { cityLookup, readQuery } from "../lookup";

export const GET = cityLookup(readQuery, (source, query) => source.searchPlaces(query));
