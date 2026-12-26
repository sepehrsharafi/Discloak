import { roundedPoint } from "../records";
import type { LatLon, StoredProject } from "../types";
import { labelOf, type Address } from "./addresses";
import { districtFromPostcode, districtName, type Commune } from "./communes";
import { addressOnLot, downloadGazetteer, type Gazetteer } from "./gazetteer";
import type { Parcel } from "./parcels";
import { distanceToShape, middleOf, nameAt } from "../shared/shapes";
import { downloadPermits, kindOf, likelyFloors, stageOf, type Permit } from "./sitadel";
import { addressLine, parseHouseNumber, tidyStreet } from "./streets";

type Location = Pick<StoredProject, "lat" | "lon" | "address" | "district" | "area" | "lotId">;

/** What a permit says about its place. */
export type Spot = Pick<Permit, "houseNumber" | "street" | "section" | "lot"> & { district: string };

/** A permit and its parcel are at one place. Farther apart than this, one of them is a typo. In meters. */
const SAME_PLACE = 150;

const distanceToStreet = (parcel: Parcel, houses: LatLon[]) =>
  Math.min(Infinity, ...houses.map((house) => distanceToShape(parcel.shape, house)));

/** The parcel a permit names. When several share the number, the one on the street of the permit. */
export function namedParcel(candidates: Parcel[], houses: LatLon[] = []): Parcel | null {
  if (candidates.length < 2) return candidates[0] ?? null;
  const [closest] = candidates
    .map((parcel) => ({ parcel, distance: distanceToStreet(parcel, houses) }))
    .sort((a, b) => a.distance - b.distance);
  return closest.distance <= SAME_PLACE ? closest.parcel : null;
}

/** Puts a permit on the map: by its address, or else by its parcel. Null when neither is known. */
export function locate(gazetteer: Gazetteer, spot: Spot): Location | null {
  const { commune, addresses, parcels, quarters } = gazetteer;
  const houses = addresses.onStreet(spot.district, spot.street);
  const parcel = namedParcel(parcels.named(spot.district, spot.section, spot.lot), houses);
  const place = placeOf(gazetteer, spot, parcel, houses);
  const district = districtName(commune, spot.district);
  if (!place || !district) return null;
  const area = nameAt(quarters, place);
  const lotId = parcel && distanceToShape(parcel.shape, place) <= SAME_PLACE ? parcel.id : parcels.at(place)?.id;
  return { ...roundedPoint(place.lat, place.lon), address: place.label, district, area: area ? [area] : undefined, lotId };
}

function placeOf(gazetteer: Gazetteer, spot: Spot, parcel: Parcel | null, houses?: Address[]): (LatLon & { label: string }) | null {
  const withLabel = (address: Address) => ({ lat: address.lat, lon: address.lon, label: labelOf(address) });
  const known = gazetteer.addresses.find(spot.district, spot.houseNumber, spot.street);
  if (known) return withLabel(known);
  if (!parcel) return null;
  // New streets and houses are not in the address base yet, but their land is in the registry.
  const middle = middleOf(parcel.shape);
  const number = parseHouseNumber(spot.houseNumber);
  if (houses && number?.number) return { ...middle, label: addressLine(number, houses[0].street) };
  const address = addressOnLot(gazetteer, parcel.id);
  if (address) return withLabel(address);
  return houses ? { ...middle, label: tidyStreet(houses[0].street) } : null;
}

/** "06938119…" names the arrondissement. In Marseille only the postcode does. */
const districtOf = (commune: Commune, permit: Permit) => {
  const code = permit.id.slice(3, 5) + permit.id.slice(5, 8);
  return districtName(commune, code) ? code : districtFromPostcode(commune, permit.postcode);
};

/** `detail` is what tells two buildings at one address apart. */
export type Filed = { project: StoredProject; detail: string };

/** Refiled plans for one building count once. The latest one speaks for it. */
export function latestPerPlace(filed: Filed[]) {
  const places = new Map<string, StoredProject>();
  for (const { project, detail } of filed) {
    const place = [project.kind, project.address, project.district, project.lotId, detail].join();
    const known = places.get(place);
    if (!known || (project.permittedOn ?? "") > (known.permittedOn ?? "")) places.set(place, project);
  }
  return [...places.values()];
}

/** Everything approved in a city, from the national permit register alone. */
export async function downloadPermitProjects(commune: Commune, filedSince: number): Promise<StoredProject[]> {
  const [permits, gazetteer] = await Promise.all([downloadPermits(commune, filedSince), downloadGazetteer(commune)]);
  const filed = [...permits.values()].flatMap((permit): Filed[] => {
    const stage = stageOf(permit);
    const kind = kindOf(permit);
    const district = districtOf(commune, permit);
    // The link to the record would show who these people are.
    if (!stage || !kind || !district || permit.isByPeople) return [];
    const location = locate(gazetteer, { ...permit, district });
    if (!location) return [];
    const { id, homes, filedOn, permittedOn } = permit;
    const floors = likelyFloors(permit.floors, homes);
    const project = { id, kind, stage, ...location, floors, homes, filedOn, permittedOn };
    // The parcel in the permit may be an old one, from before the land was divided for several buildings.
    return [{ project, detail: permit.section + permit.lot }];
  });
  return withClearedSites(latestPerPlace(filed));
}

/**
 * The register does not say whether a demolition takes down a whole building
 * or a wall. Only those on the site of a new building are sure to matter.
 */
export function withClearedSites(projects: StoredProject[]) {
  const sites = new Set(projects.filter((project) => project.kind === "new_building").map((project) => project.lotId));
  return projects.filter((project) => project.kind !== "demolition" || (project.lotId && sites.has(project.lotId)));
}
