import type { LatLon } from "../types";
import { downloadGzip } from "./download";
import { districtCodes, type Commune } from "./communes";
import { addressLine, firstStreet, isNamedStreet, parseHouseNumber, streetKey, type HouseNumber } from "./streets";

/** One entrance in the national address base. */
export type Address = LatLon & HouseNumber & { street: string; district: string };

const COLUMNS = ["numero", "rep", "nom_voie", "code_insee", "lon", "lat"] as const;

/** Permits cut long street names short. Below this length a shortened name could mean several streets. */
const ENOUGH_TO_COMPLETE = 12;
/** How far a missing house number may be from the one next door. */
const NEXT_DOOR = 4;
/** Roughly 100 meters. */
const CELL = 0.001;

const cellOf = ({ lat, lon }: LatLon) => [Math.floor(lon / CELL), Math.floor(lat / CELL)];

export class AddressBook {
  /** By arrondissement, then by street. */
  private streets = new Map<string, Map<string, Address[]>>();
  private cells = new Map<string, Address[]>();

  constructor(addresses: Address[]) {
    for (const address of addresses) {
      const district = this.streets.get(address.district) ?? new Map<string, Address[]>();
      this.streets.set(address.district, district);
      append(district, streetKey(address.street), address);
      append(this.cells, cellOf(address).join(), address);
    }
  }

  /** Every address on a street, or undefined when the street is not known. */
  onStreet(district: string, name: string) {
    const streets = this.streets.get(district);
    const key = streetKey(firstStreet(name));
    if (!streets || !key) return undefined;
    const exact = streets.get(key);
    if (exact) return exact;
    const [kind, ...rest] = key.split(" ");
    const isAlike = (known: string) =>
      // "RUE DE LA GRANDE TRUANDERI" was cut short.
      (key.length >= ENOUGH_TO_COMPLETE && known.startsWith(key)) ||
      // "DE POITIERS" lost its first word.
      known.endsWith(` ${key}`) ||
      // "RUE SCARAMELLI" is "Rue François Scaramelli".
      (rest.length > 0 && known.startsWith(`${kind} `) && known.endsWith(` ${rest.join(" ")}`));
    const alike = [...streets.keys()].filter(isAlike);
    return alike.length === 1 ? streets.get(alike[0]) : undefined;
  }

  /** The address, at the door of the closest neighbor when the register does not know the number itself. */
  find(district: string, number: string, street: string): Address | null {
    const wanted = parseHouseNumber(number);
    const houses = this.onStreet(district, street);
    if (!wanted?.number || !houses) return null;
    const gap = (house: Address) => Math.abs(house.number - wanted.number) + (house.suffix === wanted.suffix ? 0 : 0.5);
    const closest = houses.reduce((best, house) => (gap(house) < gap(best) ? house : best));
    return gap(closest) > NEXT_DOOR ? null : { ...closest, ...wanted };
  }

  /** Every address within about 100 meters. */
  around(point: LatLon) {
    const [x, y] = cellOf(point);
    return [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => this.cells.get([x + dx, y + dy].join()) ?? []));
  }
}

function append<Item>(groups: Map<string, Item[]>, key: string, item: Item) {
  const group = groups.get(key);
  if (group) group.push(item);
  else groups.set(key, [item]);
}

export const labelOf = (address: Address) => addressLine(address, address.street);

/** Every address of a city, from the national address base. */
export async function downloadAddresses(commune: Commune): Promise<Address[]> {
  const text = await downloadGzip(
    `https://adresse.data.gouv.fr/data/ban/adresses/latest/csv/adresses-${commune.department}.csv.gz`,
  );
  const [header, ...lines] = text.split("\n");
  const names = header.split(";");
  const [number, rep, street, code, lon, lat] = COLUMNS.map((name) => names.indexOf(name));
  const districts = new Set(districtCodes(commune));
  return lines.flatMap((line) => {
    const cells = line.split(";");
    const house = districts.has(cells[code]) ? parseHouseNumber(cells[number] + cells[rep]) : null;
    if (!house || house.number === 0 || !isNamedStreet(cells[street])) return [];
    return {
      ...house,
      street: cells[street],
      district: cells[code],
      lat: Number(cells[lat]),
      lon: Number(cells[lon]),
    };
  });
}
