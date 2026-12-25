import type { CenterZoomBearing, Map, PaddingOptions } from "maplibre-gl";
import type { LatLon } from "@/cities/types";
import { boundsOf } from "@/lib/area";
import { type Bounds, boundsAround } from "@/lib/geo";

export type Padding = Required<PaddingOptions>;

/** A little air between what should show and the edge of the free space. */
const AIR = 1.12;

/** What has to show for the whole circle to be there. */
export const aroundCircle = (center: LatLon, distance: number) => boundsAround(center, distance * AIR);

/** The same for a drawn area. */
export function aroundArea(corners: LatLon[]): Bounds {
  const { south, west, north, east } = boundsOf(corners);
  const [dLat, dLon] = [((north - south) * (AIR - 1)) / 2, ((east - west) * (AIR - 1)) / 2];
  return { south: south - dLat, west: west - dLon, north: north + dLat, east: east + dLon };
}

/** Where the map has to be to show all of it beside the panel. */
export function cameraFor(map: Map, { south, west, north, east }: Bounds, padding: Padding): CenterZoomBearing | undefined {
  return map.cameraForBounds([[west, south], [east, north]], { padding });
}

/** Fast at first, then settling. For moves within the neighborhood. */
export const settle = { duration: 700, easing: (t: number) => 1 - (1 - t) ** 4 };
