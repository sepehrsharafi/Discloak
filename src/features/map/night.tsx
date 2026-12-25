"use client";

import type { GeoJSONSource, GeoJSONSourceSpecification, Map, MapLayerMouseEvent } from "maplibre-gl";
import { animate, useReducedMotion } from "motion/react";
import { useEffect } from "react";
import type { LatLon, LinkedBuilding } from "@/cities/types";
import { circleRing, distanceBetween } from "@/lib/geo";
import type { Padding } from "./camera";
import { MapLabel } from "./map-label";
import { useMap } from "./map-context";
import { Pin } from "./pin";
import { tintMap } from "./style";

const LIGHTS = "linked-lights";
const GLOW = "linked-glow";
const WAVE = "linked-wave";

function addLayers(map: Map) {
  if (map.getSource(LIGHTS)) return;
  const empty: GeoJSONSourceSpecification = { type: "geojson", data: { type: "FeatureCollection", features: [] } };
  map.addSource(LIGHTS, empty);
  map.addSource(WAVE, empty);
  map.addLayer({
    id: WAVE, type: "line", source: WAVE,
    paint: { "line-color": "#ffe21f", "line-width": 2, "line-opacity": 0 },
  });
  map.addLayer({
    id: GLOW, type: "circle", source: LIGHTS,
    paint: { "circle-color": "#ffe21f", "circle-blur": 1, "circle-opacity": 0.5, "circle-radius": 0, "circle-pitch-alignment": "map" },
  });
  map.addLayer({
    id: LIGHTS, type: "circle", source: LIGHTS,
    paint: { "circle-color": "#ffe21f", "circle-radius": 0 },
  });
}

/** Lights every building the wave has passed. New ones flare up, then settle. */
function lightUp(map: Map, wave: number) {
  const size = (radius: number) =>
    [
      "interpolate", ["linear"], ["-", wave, ["get", "delay"]],
      0, 0,
      0.03, radius * 2.2,
      0.14, radius,
    ] as never;
  map.setPaintProperty(LIGHTS, "circle-radius", size(4));
  map.setPaintProperty(GLOW, "circle-radius", size(18));
}

type Props = {
  origin: LatLon;
  buildings: LinkedBuilding[];
  padding: Padding;
  /** Counts up while the lights come on, from 0 to 1. */
  onProgress: (share: number) => void;
  /** The building whose name shows, from here or from the list in the panel. */
  pointedAt: LinkedBuilding | null;
  onPoint: (building: LinkedBuilding | null) => void;
  onGo: (building: LinkedBuilding) => void;
};

/** The city at night, with every linked building switching its light on. */
export function Night({ origin, buildings, padding, onProgress, pointedAt, onPoint, onGo }: Props) {
  const map = useMap();
  const still = useReducedMotion() ?? false;
  const { lat, lon } = origin;
  const { top, right, bottom, left } = padding;

  // Goes back to where the map was when the lights go off. Has to come first, before the map zooms out.
  useEffect(() => {
    if (!map) return;
    const before = { center: map.getCenter(), zoom: map.getZoom() };
    return () => {
      map.easeTo({ ...before, duration: 1000 });
    };
  }, [map]);

  // Zooms out until everything fits, and again when the screen changes.
  useEffect(() => {
    if (!map) return;
    const lats = [lat, ...buildings.map((building) => building.lat)];
    const lons = [lon, ...buildings.map((building) => building.lon)];
    map.fitBounds(
      [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]],
      { padding: { top: top + 40, right: right + 40, bottom, left: left + 40 }, maxZoom: 15, duration: 1500 },
    );
  }, [map, lat, lon, buildings, top, right, bottom, left]);

  useEffect(() => {
    if (!map) return;
    addLayers(map);
    tintMap(map, "night");

    const center = { lat, lon };
    const reach = Math.max(1, ...buildings.map((building) => distanceBetween(center, building)));
    map.getSource<GeoJSONSource>(LIGHTS)?.setData({
      type: "FeatureCollection",
      features: buildings.map((building, index) => ({
        type: "Feature",
        properties: { index, delay: distanceBetween(center, building) / reach },
        geometry: { type: "Point", coordinates: [building.lon, building.lat] },
      })),
    });

    const spread = animate(0, 1, {
      duration: still ? 0 : 1.8,
      delay: still ? 0 : 0.35,
      ease: [0.45, 0, 0.35, 1],
      onUpdate(share) {
        lightUp(map, share * 1.14);
        onProgress(share);
        map.setPaintProperty(WAVE, "line-opacity", still ? 0 : 0.8 * (1 - share));
        map.getSource<GeoJSONSource>(WAVE)?.setData({
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: circleRing(center, Math.max(1, share * reach)) },
        });
      },
    });

    return () => {
      spread.stop();
      lightUp(map, -1);
      map.setPaintProperty(WAVE, "line-opacity", 0);
      tintMap(map, "day");
    };
  }, [map, lat, lon, buildings, still, onProgress]);

  useEffect(() => {
    if (!map) return;
    const canvas = map.getCanvas();
    const at = (event: MapLayerMouseEvent) => buildings[event.features?.[0]?.properties.index];
    const listeners = [
      map.on("mousemove", GLOW, (event) => {
        canvas.style.cursor = "pointer";
        onPoint(at(event) ?? null);
      }),
      map.on("mouseleave", GLOW, () => {
        canvas.style.cursor = "";
        onPoint(null);
      }),
      map.on("click", GLOW, (event) => {
        const building = at(event);
        if (building) onGo(building);
      }),
    ];
    return () => {
      canvas.style.cursor = "";
      listeners.forEach((listener) => listener.unsubscribe());
    };
  }, [map, buildings, onPoint, onGo]);

  if (!pointedAt) return null;
  return (
    <Pin key={pointedAt.lotId} lat={pointedAt.lat} lon={pointedAt.lon} className="pointer-events-none z-5">
      <span className="block size-4 rounded-full bg-yellow ring-4 ring-white" />
      <MapLabel above={18} lit>
        {pointedAt.address}
      </MapLabel>
    </Pin>
  );
}
