"use client";

import type { Map } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { type ReactNode, useCallback, useState } from "react";
import { defaultCity } from "@/cities";
import { NEIGHBORHOOD, startOf } from "@/features/explore/journey";
import { MapContext } from "./map-context";
import { createStyle } from "./style";

/** The page's own font, as the list of family names MapLibre expects. */
const pageFont = () =>
  getComputedStyle(document.body)
    .fontFamily.split(",")
    .map((family) => family.trim().replaceAll('"', ""));

/** MapLibre is large, so it loads on its own and never holds up the start screen. */
async function loadMapLibre() {
  const maplibre = await import("maplibre-gl");
  // The bundler moves files around, so MapLibre has to be told where its worker went.
  maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
  return maplibre;
}

type MapLibre = Awaited<ReturnType<typeof loadMapLibre>>;

function createMap(maplibre: MapLibre, container: HTMLElement) {
  const { lat, lon } = startOf(defaultCity);
  const map = new maplibre.Map({
    container,
    style: createStyle(pageFont()),
    center: [lon, lat],
    zoom: NEIGHBORHOOD,
    minZoom: 2,
    maxZoom: 20,
    maxPitch: 0,
    dragRotate: false,
    pitchWithRotate: false,
    // Three pixels per point take more than twice the work of two, and look the same on a map.
    pixelRatio: devicePixelRatio > 2 ? 2 : undefined,
    // Fine for private use. A public site has to credit OpenStreetMap, OpenMapTiles and OpenFreeMap.
    attributionControl: false,
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  return map;
}

/**
 * One map that stays alive while everything on top of it changes. It comes last
 * in the document, so the keyboard reaches the controls first, and not at all
 * while the start screen covers it.
 */
export function MapStage({ covered, wanted, children }: { covered: boolean; /** Until then, nothing of the map loads. */ wanted: boolean; children: ReactNode }) {
  const [map, setMap] = useState<Map | "failed" | null>(null);

  // The map belongs to its element: a new element gets a new map, a removed one takes its map along.
  const attachMap = useCallback((element: HTMLDivElement) => {
    let created: Map | undefined;
    let left = false;
    loadMapLibre()
      .then((maplibre) => {
        if (left) return;
        const next = createMap(maplibre, element);
        // Not "load", which waits for every tile.
        next.once("style.load", () => setMap(next));
        created = next;
      })
      .catch((error) => {
        console.error(error);
        if (!left) setMap("failed");
      });
    return () => {
      left = true;
      setMap(null);
      created?.remove();
    };
  }, []);

  return (
    <MapContext value={map}>
      {children}
      <div inert={covered} className="fixed inset-0 -z-1">
        {wanted && <div ref={attachMap} className="size-full" />}
      </div>
    </MapContext>
  );
}
