import type { LatLon } from "../types";
import { distanceBetween } from "@/lib/geo";
import { titleCase } from "@/lib/text";
import { datasets, fetchExport } from "./open-data";

/** Every suburb that lies in the City of Melbourne, at least for a part. */
const SUBURBS = [
  "North Melbourne", "East Melbourne", "West Melbourne", "Port Melbourne", "Melbourne", "Carlton North", "Carlton",
  "Docklands", "Southbank", "South Wharf", "South Yarra", "Kensington", "Parkville", "Flemington",
];

const ADDRESS_LINE = new RegExp(
  String.raw`(?:^|[\s,])(\d+[A-Z]?(?:-\d+[A-Z]?)?) ([A-Z][A-Z' .-]*?),? (${SUBURBS.join("|")})(?:,? VIC)?,?(?: (\d+))?$`,
  "i",
);

export type StreetAddress = {
  /** "42-48", as written on the record. */
  houseNumber: string;
  street: string;
  suburb: string;
  postcode?: string;
  /** What comes before the number: a building name, or the floor of a tenant. */
  prefix: string;
};

/**
 * Reads "Royal Standard Hotel, 333-337 William Street, WEST MELBOURNE VIC 3003"
 * and "102 Alfred Street, North Melbourne, 3051". Null without a house number,
 * or outside the city.
 */
export function readAddress(line: string): StreetAddress | null {
  const text = line.replace(/\s+/g, " ").trim();
  const match = text.match(ADDRESS_LINE);
  if (!match) return null;
  const [, houseNumber, street, suburb, postcode] = match;
  return {
    houseNumber: houseNumber.toUpperCase(),
    street,
    suburb: titleCase(suburb),
    postcode,
    prefix: text.slice(0, match.index).replace(/,\s*$/, ""),
  };
}

export const streetLine = ({ houseNumber, street }: StreetAddress) => `${houseNumber} ${street}`;

/**
 * "Melbourne" is the name of the city, of its center and of the strip along
 * St Kilda Road. The postcode tells the last two apart.
 */
export const areaOf = ({ suburb, postcode }: Pick<StreetAddress, "suburb" | "postcode">) => {
  if (suburb !== "Melbourne") return suburb;
  return postcode === "3004" ? "St Kilda Road" : "Melbourne CBD";
};

/** The same for every spelling of a street, to compare records. */
export const streetKey = (street: string) => street.toUpperCase().replace(/[^A-Z0-9]+/g, "");

export function houseNumbers(houseNumber: string) {
  const [from, to = from] = houseNumber.split("-").map((part) => parseInt(part, 10));
  return { from, to: Math.max(from, to) };
}

/** One range of house numbers runs along one side of the street, so 2-10 does not contain 5. */
export function sharesHouseNumbers(a: string, b: string) {
  const [first, second] = [houseNumbers(a), houseNumbers(b)];
  return first.from <= second.to && second.from <= first.to && first.from % 2 === second.from % 2;
}

/** For records of one site that write the house numbers differently: "11-13" and "11". */
export const sameAddress = (a: StreetAddress, b: StreetAddress) =>
  streetKey(a.street) === streetKey(b.street) && sharesHouseNumbers(a.houseNumber, b.houseNumber);

/** "945-967" covers "951". */
const covers = (whole: StreetAddress, part: StreetAddress) => {
  const [outer, inner] = [houseNumbers(whole.houseNumber), houseNumbers(part.houseNumber)];
  return outer.from <= inner.from && outer.to >= inner.to;
};

/** A property with its outline, kept up to date by the city. */
type PropertyRow = { address: string; property_id: number; polyarea: string | null; geo_point_2d: LatLon };

export type Property = {
  address: StreetAddress;
  id: string;
  /** The middle of the property. */
  point: LatLon;
  /** Square meters. */
  size: number;
};

/** Streets with the same name in two suburbs are farther apart than this. */
export const SAME_STREET = 400;

/** Finds the property at an address. The records spell the suburb differently along its border. */
export function createLocator(properties: Property[]) {
  const byStreet = Map.groupBy(properties, ({ address }) => streetKey(address.street));
  return (address: StreetAddress): Property | undefined => {
    const matches = (byStreet.get(streetKey(address.street)) ?? []).filter((property) => sameAddress(property.address, address));
    const sameSuburb = matches.filter((property) => property.address.suburb === address.suburb);
    const candidates = sameSuburb.length > 0 ? sameSuburb : matches;
    const [first] = candidates;
    if (!candidates.every(({ point }) => distanceBetween(point, first.point) <= SAME_STREET)) return undefined;
    return (
      candidates.find((property) => property.address.houseNumber === address.houseNumber) ??
      candidates.find((property) => covers(property.address, address)) ??
      first
    );
  };
}

/** The property, unless it is only a neighbor that shares a house number. */
export const propertyOf = (address: StreetAddress, property: Property | undefined) =>
  property && covers(property.address, address) ? property : undefined;

export async function downloadProperties(): Promise<Property[]> {
  const rows = await fetchExport<PropertyRow>(datasets.properties, {
    select: "address,property_id,polyarea,geo_point_2d",
    where: "address is not null and property_id is not null",
  });
  return rows.flatMap((row): Property[] => {
    const address = readAddress(row.address);
    return address
      ? [{ address, id: String(row.property_id), point: row.geo_point_2d, size: Number(row.polyarea) || Infinity }]
      : [];
  });
}
