import { searchAddresses } from "@/streets/search-addresses";
import { cityLookup, readQuery } from "../lookup";

export const GET = cityLookup(readQuery, (source, query, city) => searchAddresses(city, source, query));
