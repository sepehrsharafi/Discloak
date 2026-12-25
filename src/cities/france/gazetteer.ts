import type { LatLon } from "../types";
import { distanceBetween } from "@/lib/geo";
import { AddressBook, downloadAddresses, type Address } from "./addresses";
import type { Commune } from "./communes";
import { downloadJson } from "./download";
import { downloadParcels, type ParcelMap } from "./parcels";
import { contains, type Geometry } from "./shapes";

type Quarter = { name: string; shape: Geometry };

/** Everything needed to put a record on the map of one city. */
export type Gazetteer = {
  commune: Commune;
  addresses: AddressBook;
  parcels: ParcelMap;
  quarters: Quarter[];
  /** The parcel behind each address, filled in as they are asked for. */
  lotOf: (address: Address) => string | undefined;
};

/** Each city names its neighborhoods in a column of its own. */
type QuarterProperties = { l_qu?: string; nom?: string };

async function downloadQuarters(commune: Commune): Promise<Quarter[]> {
  const { features } = await downloadJson<{ features: { geometry: Geometry; properties: QuarterProperties }[] }>(
    commune.quarters,
  );
  return features.map(({ geometry, properties }) => ({
    name: (properties.l_qu ?? properties.nom ?? "").replace(/^Quartier /, ""),
    shape: geometry,
  }));
}

export async function downloadGazetteer(commune: Commune): Promise<Gazetteer> {
  const [addresses, parcels, quarters] = await Promise.all([
    downloadAddresses(commune),
    downloadParcels(commune),
    downloadQuarters(commune),
  ]);
  const lots = new Map<Address, string | undefined>();
  const lotOf = (address: Address) => {
    if (!lots.has(address)) lots.set(address, parcels.at(address)?.id);
    return lots.get(address);
  };
  return { commune, addresses: new AddressBook(addresses), parcels, quarters, lotOf };
}

export const quarterAt = ({ quarters }: Gazetteer, point: LatLon) =>
  quarters.find((quarter) => contains(quarter.shape, point))?.name;

/** The address of a parcel. Of several, the one closest to its middle. */
export function addressOnLot({ addresses, parcels, lotOf }: Gazetteer, lotId: string): Address | null {
  const middle = parcels.middle(lotId);
  if (!middle) return null;
  const distance = (address: Address) => distanceBetween(address, middle);
  const own = addresses.around(middle).filter((address) => lotOf(address) === lotId);
  return own.length > 0 ? own.reduce((best, address) => (distance(address) < distance(best) ? address : best)) : null;
}
