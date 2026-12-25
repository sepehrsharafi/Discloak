import { suggestStreets } from "@/streets/search-addresses";
import { cityLookup, readQuery } from "../lookup";

export const GET = cityLookup(readQuery, (_, query, city) => suggestStreets(city, query));
