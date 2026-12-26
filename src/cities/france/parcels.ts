import type { LatLon } from "../types";
import { boundsAround } from "@/lib/geo";
import { inTurns } from "@/lib/in-turns";
import { districtCodes, lotIdFromParts, type Commune } from "./communes";
import { downloadGzip } from "./download";
import { boundsOf, distanceToShape, middleOf, type Geometry } from "../shared/shapes";

/** An entrance can lie a little outside its parcel, on the sidewalk. */
export const DOORSTEP = 20;

export type Parcel = { id: string; shape: Geometry };

/** The parcel a point is on, or the closest one within a few steps. */
export function parcelAt(parcels: Parcel[], point: LatLon): Parcel | null {
  let best: { parcel: Parcel; distance: number } | null = null;
  for (const parcel of parcels) {
    const distance = distanceToShape(parcel.shape, point);
    if (distance === 0) return parcel;
    if (distance <= DOORSTEP && distance < (best?.distance ?? Infinity)) best = { parcel, distance };
  }
  return best?.parcel ?? null;
}

/** Roughly 100 meters. */
const CELL = 0.001;

const cellNumber = (degrees: number) => Math.floor(degrees / CELL);

type BoundedParcel = Parcel & { bounds: ReturnType<typeof boundsOf> };

/** All parcels of a city, quick to search by number and by place. */
export class ParcelMap {
  private byId = new Map<string, Parcel>();
  /** Without the three digits for the neighborhood, which permits leave out. */
  private byShortId = new Map<string, Parcel[]>();
  private cells = new Map<string, BoundedParcel[]>();

  constructor(parcels: Parcel[]) {
    for (const parcel of parcels) {
      this.byId.set(parcel.id, parcel);
      const shortId = parcel.id.slice(0, 5) + parcel.id.slice(8);
      this.byShortId.set(shortId, [...(this.byShortId.get(shortId) ?? []), parcel]);
      const bounds = boundsOf(parcel.shape);
      for (let x = cellNumber(bounds.west); x <= cellNumber(bounds.east); x++) {
        for (let y = cellNumber(bounds.south); y <= cellNumber(bounds.north); y++) {
          const known = this.cells.get(`${x},${y}`);
          if (known) known.push({ ...parcel, bounds });
          else this.cells.set(`${x},${y}`, [{ ...parcel, bounds }]);
        }
      }
    }
  }

  has(lotId: string) {
    return this.byId.has(lotId);
  }

  /** Parcels with this section and number. In Marseille every neighborhood starts counting again. */
  named(district: string, section: string, number: string) {
    const lotId = lotIdFromParts(district, "", section, number);
    return (lotId && this.byShortId.get(lotId)) || [];
  }

  middle(lotId: string) {
    const parcel = this.byId.get(lotId);
    return parcel ? middleOf(parcel.shape) : null;
  }

  at(point: LatLon) {
    const reach = boundsAround(point, DOORSTEP);
    const near = new Map<string, Parcel>();
    for (let x = cellNumber(reach.west); x <= cellNumber(reach.east); x++) {
      for (let y = cellNumber(reach.south); y <= cellNumber(reach.north); y++) {
        for (const parcel of this.cells.get(`${x},${y}`) ?? []) {
          const { south, west, north, east } = parcel.bounds;
          const isNear = south <= reach.north && north >= reach.south && west <= reach.east && east >= reach.west;
          if (isNear) near.set(parcel.id, parcel);
        }
      }
    }
    return parcelAt([...near.values()], point);
  }
}

/** The land registry of a city, as published by Etalab. */
export async function downloadParcels(commune: Commune) {
  const files = await inTurns(districtCodes(commune), async (district) => {
    const url = `https://cadastre.data.gouv.fr/data/etalab-cadastre/latest/geojson/communes/${commune.department}/${district}/cadastre-${district}-parcelles.json.gz`;
    const { features } = JSON.parse(await downloadGzip(url)) as {
      features: { geometry: Geometry; properties: { id: string } }[];
    };
    return features.map(({ geometry, properties }): Parcel => ({ id: properties.id, shape: geometry }));
  });
  return new ParcelMap(files.flat());
}
