import { fetchBuildings, type Building } from "@/cities/france/buildings";
import { parcelAt } from "@/cities/france/parcels";
import { fetchParcels } from "@/cities/france/places";
import type { LatLon } from "@/cities/types";
import { aimAt, between, buildingAt, type Aim } from "./facade";
import { wallShare } from "./panorama";
import type { BuildingPhoto } from "./types";

/**
 * Panoramax, the open street photo service of the French mapping agency and
 * OpenStreetMap France. Its 360 degree photos come with the exact place and
 * direction of the camera, so they can be aimed at one building. Faces and
 * number plates are blurred at the source.
 *
 * A photo has to pass three rules, or there is none:
 * 1. The land registry and the map say which building the address belongs to.
 * 2. A survey car, which knows its place and direction exactly, had that
 *    building right in front of it, filling most of the picture.
 * 3. The picture shows a wall there, not sky, glare or leaves.
 */
const SERVERS = { ign: "https://panoramax.ign.fr", osm: "https://panoramax.openstreetmap.fr" } as const;
export type StreetServer = keyof typeof SERVERS;

/** Cameras this far from the door are worth a look. In meters. */
const REACH = 35;
/** How many years older a photo may be than the newest one, if it was taken from a better spot. */
const YEARS_APART = 4;
/** Cameras on bikes are off by up to 10 meters and 50 degrees, enough to show the house next door. In meters. */
const PRECISE = 2;

/** Where a wall is expected, this much has to look like one. */
const ENOUGH_WALL = 0.7;
/** The best few are looked at, the rest is not worth the wait. */
const CANDIDATES = 3;
/** On the roof of a car or on a helmet. In meters. */
const CAMERA_HEIGHT = 2;
/** Above parked cars and hedges. */
const LOWEST = 2.5;
const USUAL_HEIGHT = 9;
/** The top of the picture, in degrees above the horizon. */
const HIGHEST_ANGLE = 40;

const LICENCES: Record<string, string> = { "etalab-2.0": "Licence Ouverte 2.0", "CC-BY-SA-4.0": "CC BY-SA 4.0" };

type Feature = {
  id: string;
  geometry: { coordinates: [number, number] };
  properties: {
    datetime: string;
    license: string;
    "view:azimuth"?: number;
    "quality:horizontal_accuracy"?: number;
    "pers:interior_orientation"?: { field_of_view?: number };
  };
  providers?: { name: string }[];
};

async function photosAround(server: StreetServer, { lat, lon }: LatLon) {
  const query = new URLSearchParams({ place_position: `${lon},${lat}`, place_distance: `3-${REACH}`, limit: "100" });
  const response = await fetch(`${SERVERS[server]}/api/search?${query}`, { signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error(`Panoramax answered ${response.status}`);
  const { features } = (await response.json()) as { features: Feature[] };
  return features.map((feature) => ({ server, feature }));
}

type Found = Awaited<ReturnType<typeof photosAround>>[number];

/** Whether a photo looks all around, may be shown, and knows exactly where it was taken. */
const isUsable = ({ properties }: Feature) =>
  properties["pers:interior_orientation"]?.field_of_view === 360 &&
  properties.license in LICENCES &&
  (properties["quality:horizontal_accuracy"] ?? Infinity) <= PRECISE;

export type View = { server: StreetServer; feature: Feature; yaw: number; aim: Aim };

/** The views in which a building fills most of the picture, best first. */
export function viewsOf(found: Found[], target: Building, door: LatLon, buildings: Building[]): View[] {
  const views = found.flatMap(({ server, feature }) => {
    const { datetime, "view:azimuth": azimuth } = feature.properties;
    // A photo from before the building was finished shows something else.
    if (azimuth === undefined || !isUsable(feature) || (target.since && datetime < target.since)) return [];
    const [lon, lat] = feature.geometry.coordinates;
    const aim = aimAt({ lat, lon }, target, door, buildings);
    return aim ? { server, feature, aim, yaw: Math.round(between(azimuth, aim.bearing) + 360) % 360 } : [];
  });
  const yearOf = ({ feature }: View) => Number(feature.properties.datetime.slice(0, 4));
  const newest = Math.max(...views.map(yearOf));
  return views.filter((view) => yearOf(view) >= newest - YEARS_APART).sort((a, b) => b.aim.share - a.aim.share);
}

/** Every direction in which the front of a building should be, above what is parked before it. */
export function directionsOf({ aim, yaw }: Pick<View, "aim" | "yaw">, height = USUAL_HEIGHT) {
  const steps = [0.1, 0.3, 0.5, 0.7, 0.9];
  return aim.front.flatMap(({ bearing, distance }) => {
    const angle = (level: number) => (Math.atan2(level - CAMERA_HEIGHT, distance) * 180) / Math.PI;
    const [bottom, top] = [angle(LOWEST), Math.min(HIGHEST_ANGLE, angle(height))];
    return steps.map((step) => ({ yaw: yaw + between(aim.bearing, bearing), up: bottom + step * (top - bottom) }));
  });
}

async function download(server: StreetServer, id: string, size: "thumb" | "sd") {
  const response = await fetch(`${SERVERS[server]}/api/pictures/${id}/${size}.jpg`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Panoramax answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** The first of the best views that really shows a wall. */
async function firstClear(views: View[], height: number | undefined) {
  const shares = await Promise.all(
    views.map(async (view) => wallShare(await download(view.server, view.feature.id, "thumb"), directionsOf(view, height))),
  );
  return views.find((_, index) => shares[index] >= ENOUGH_WALL);
}

export async function streetPhoto(city: string, door: LatLon): Promise<BuildingPhoto | null> {
  const servers = Object.keys(SERVERS) as StreetServer[];
  const [answers, buildings, parcels] = await Promise.all([
    Promise.allSettled(servers.map((server) => photosAround(server, door))),
    fetchBuildings(door, REACH + 15),
    fetchParcels([door]),
  ]);
  const found = answers.flatMap((answer) => (answer.status === "fulfilled" ? answer.value : []));
  if (found.length === 0 && answers.some((answer) => answer.status === "rejected")) {
    throw new Error("Panoramax is not answering");
  }
  const land = parcelAt(parcels, door);
  const target = land && buildingAt(buildings, land.shape, door);
  if (!target) return null;
  const view = await firstClear(viewsOf(found, target, door, buildings).slice(0, CANDIDATES), target.height);
  if (!view) return null;
  const { server, feature, yaw } = view;
  return {
    src: `/api/${city}/photo/view?${new URLSearchParams({ server, id: feature.id, yaw: String(yaw) })}`,
    takenOn: feature.properties.datetime.slice(0, 10),
    credit: `${feature.providers?.[0]?.name ?? "Contributor"} on Panoramax`,
    licence: LICENCES[feature.properties.license],
    pageUrl: `${SERVERS[server]}/#focus=pic&pic=${feature.id}`,
  };
}

/** Only photos from the known servers, so nothing else can be fetched through us. */
export const isPanorama = (server: string, id: string) => Object.hasOwn(SERVERS, server) && /^[0-9a-f-]{36}$/.test(id);

/** The 360 degree photo behind a view. The small version is sharp enough for a card, and thirty times lighter. */
export const downloadPanorama = (server: string, id: string) => download(server as StreetServer, id, "sd");
