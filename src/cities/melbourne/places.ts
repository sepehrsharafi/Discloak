import { readTypedAddress, type TypedAddress } from "../australia/addresses";
import type { LatLon, Place } from "../types";
import { readAddress, sharesHouseNumbers, streetLine } from "./addresses";
import { datasets, fetchRecords, quoted } from "./open-data";
import { distanceBetween } from "@/lib/geo";

/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;
const SUGGESTIONS = 8;
/** The most that the portal returns at once. */
const PAGE = "100";

/** One house number: "56", "River Esplanade", "Docklands". Boathouses and parks have none. */
type AddressRow = { street_no: string; str_name: string; suburb: string; geo_point_2d: LatLon };
const ADDRESS_COLUMNS = "street_no,str_name,suburb,geo_point_2d";
const IS_ADDRESS = "street_no is not null and str_name is not null and suburb is not null";

/** One property: "Trader Shed, Queen Victoria Market, 500 Queen Street, MELBOURNE VIC 3000". */
type PropertyRow = { address: string; geo_point_2d: LatLon };
const PROPERTY_COLUMNS = "address,geo_point_2d";

const placeOfAddress = ({ street_no, str_name, suburb, geo_point_2d }: AddressRow): Place => ({
  // The list says "O'connell Street" and "Mcnamara Mews".
  label: `${street_no} ${str_name}`.replace(/\b(O'|Mc)([a-z])/g, (_, start: string, letter: string) => start + letter.toUpperCase()),
  district: suburb,
  lat: geo_point_2d.lat,
  lon: geo_point_2d.lon,
});

function placesOfProperty({ address, geo_point_2d }: PropertyRow): Place[] {
  const read = readAddress(address);
  return read ? [{ label: streetLine(read), district: read.suburb, lat: geo_point_2d.lat, lon: geo_point_2d.lon }] : [];
}

const uniquePlaces = (places: Place[]) => [
  ...new Map(places.map((place) => [`${place.label}, ${place.district}`, place])).values(),
];

/** The portal only finds "A'Beckett Street" with the apostrophe that nobody types. */
const withApostrophe = (street: string) => street.replace(/^A ?BECKETT\b/, "A'BECKETT");

/** "30 Collins" is first of all 30 Collins Street, then 300 Collins Street, then 30 Little Collins Street. */
export function bestFirst({ houseNumber, street }: TypedAddress) {
  const rank = ({ label }: Place) => {
    const [number, ...name] = label.toUpperCase().split(" ");
    return (name.join(" ").startsWith(street.split(" ")[0]) ? 0 : 2) + (number === houseNumber ? 0 : 1);
  };
  return (a: Place, b: Place) => rank(a) - rank(b) || parseInt(a.label, 10) - parseInt(b.label, 10);
}

async function searchAddresses({ houseNumber, street }: TypedAddress) {
  const rows = await fetchRecords<AddressRow>(datasets.addresses, {
    select: ADDRESS_COLUMNS,
    where: `startswith(street_no, ${quoted(houseNumber)}) and address_pnt like ${quoted(`${street}*`)} and ${IS_ADDRESS}`,
    limit: PAGE,
  });
  return rows.map(placeOfAddress).sort(bestFirst({ houseNumber, street }));
}

const searchProperties = async (text: string) => {
  const rows = await fetchRecords<PropertyRow>(datasets.properties, {
    select: PROPERTY_COLUMNS,
    where: `address like ${quoted(`${text}*`)}`,
    limit: PAGE,
  });
  return rows.flatMap(placesOfProperty);
};

/** Addresses, or the address of a building by its name: "Queen Victoria Market". */
export async function fetchPlaces(query: string): Promise<Place[]> {
  const typed = readTypedAddress(query);
  if (!typed) {
    const name = query.trim();
    return /^[a-z]{3}/i.test(name) ? uniquePlaces(await searchProperties(name)).slice(0, SUGGESTIONS) : [];
  }
  const street = withApostrophe(typed.street);
  // The end of a range like "17-31" is of no use here.
  const [houseNumber] = typed.houseNumber.split("-");
  const places = await searchAddresses({ houseNumber, street });
  if (places.length > 0) return uniquePlaces(places).slice(0, SUGGESTIONS);

  // Streets that are newer than the list of house numbers. Their properties are known.
  const properties = await searchProperties(street);
  return uniquePlaces(properties.filter(({ label }) => sharesHouseNumbers(label, houseNumber))).slice(0, SUGGESTIONS);
}

export async function fetchPlaceAt(point: LatLon): Promise<Place | null> {
  const spot = `geom'POINT(${point.lon} ${point.lat})'`;
  const nearest = {
    where: `within_distance(geo_point_2d, ${spot}, ${CLOSE_ENOUGH}m)`,
    order_by: `distance(geo_point_2d, ${spot})`,
  };
  const [address] = await fetchRecords<AddressRow>(datasets.addresses, {
    ...nearest,
    select: ADDRESS_COLUMNS,
    where: `${nearest.where} and ${IS_ADDRESS}`,
    limit: "1",
  });
  if (address) return placeOfAddress(address);

  const properties = await fetchRecords<PropertyRow>(datasets.properties, { ...nearest, select: PROPERTY_COLUMNS, limit: "10" });
  const place = properties.flatMap(placesOfProperty).at(0);
  return place && distanceBetween(point, place) <= CLOSE_ENOUGH ? place : null;
}
