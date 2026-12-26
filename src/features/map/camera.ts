import type { CenterZoomBearing, Map, PaddingOptions, Subscription } from "maplibre-gl";
import type { LatLon } from "@/cities/types";
import { boundsOf } from "@/lib/area";
import { type Bounds, boundsAround } from "@/lib/geo";
import { fromMercator, toMercator } from "@/lib/mercator";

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

/** Where the map has to be to show all of it beside the panel. In a window too small for that, it goes on behind the panel. */
export function cameraFor(map: Map, { south, west, north, east }: Bounds, padding: Padding): CenterZoomBearing {
  const bounds: [[number, number], [number, number]] = [[west, south], [east, north]];
  return map.cameraForBounds(bounds, { padding }) ?? map.cameraForBounds(bounds) ?? { center: [(west + east) / 2, (south + north) / 2], zoom: map.getZoom() };
}

/** One world is this many pixels wide at zoom 0. */
const WORLD = 512;

/** The middle of the part of the screen that nothing covers. */
export const middleOf = ({ top, right, bottom, left }: Padding) => ({
  x: (left + window.innerWidth - right) / 2,
  y: (top + window.innerHeight - bottom) / 2,
});

/** Where the map has to be to show a point in the middle of the free space. */
export function centeredOn(point: LatLon, zoom: number, padding: Padding): CenterZoomBearing {
  const { x, y } = toMercator(point);
  const middle = middleOf(padding);
  const pixel = 1 / (WORLD * 2 ** zoom);
  const { lat, lon } = fromMercator({
    x: x + (window.innerWidth / 2 - middle.x) * pixel,
    y: y + (window.innerHeight / 2 - middle.y) * pixel,
  });
  return { center: [lon, lat], zoom };
}

/** The corners of what shows in the free space while the map is at `center`. */
export function visibleCorners(center: LatLon, zoom: number, { top, right, bottom, left }: Padding): LatLon[] {
  const { x, y } = toMercator(center);
  const pixel = 1 / (WORLD * 2 ** zoom);
  const at = (screenX: number, screenY: number) =>
    fromMercator({ x: x + (screenX - window.innerWidth / 2) * pixel, y: y + (screenY - window.innerHeight / 2) * pixel });
  const [east, south] = [window.innerWidth - right, window.innerHeight - bottom];
  return [at(left, top), at(east, top), at(east, south), at(left, south)];
}

/** How much farther out the map waits behind the start screen, in zoom levels. */
const PULLED_BACK = 0.6;

/** Puts the map in place while the start screen still covers it, and says when there is something to see. */
export function prepare(map: Map, camera: CenterZoomBearing, { lat, lon }: LatLon, onDrawn: () => void): Subscription {
  map.stop();
  map.jumpTo(camera);
  map.easeTo({ zoom: (camera.zoom ?? map.getZoom()) - PULLED_BACK, around: [lon, lat], duration: 0 });
  const frames = map.on("render", () => {
    if (!map.isSourceLoaded("city")) return;
    frames.unsubscribe();
    onDrawn();
  });
  map.triggerRepaint();
  return frames;
}

/** Closes in on the spot while the start screen opens. Nothing has to load on the way, it is all there already. */
export function closeIn(map: Map, camera: CenterZoomBearing, { lat, lon }: LatLon, seconds: number, onLand: () => void): Subscription {
  const container = map.getContainer();
  // The start screen did not wait for a map that took too long, so this one still has to go there.
  if (Math.abs(map.getZoom() - ((camera.zoom ?? 0) - PULLED_BACK)) > 0.01) map.jumpTo(camera);
  container.style.pointerEvents = "none";
  const landing = map.on("moveend", () => {
    landing.unsubscribe();
    container.style.pointerEvents = "";
    onLand();
  });
  map.easeTo({ zoom: camera.zoom, around: [lon, lat], duration: seconds * 1000, easing: (t) => 1 - (1 - t) ** 3 });
  return {
    unsubscribe() {
      container.style.pointerEvents = "";
      landing.unsubscribe();
    },
  };
}

/** Fast at first, then settling. For moves within the neighborhood. */
export const settle = { duration: 700, easing: (t: number) => 1 - (1 - t) ** 4 };
