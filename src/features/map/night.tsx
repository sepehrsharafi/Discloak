"use client";

import type { MapMouseEvent } from "maplibre-gl";
import { animate, type MotionValue, useReducedMotion } from "motion/react";
import { useEffect } from "react";
import type { LatLon, LinkedBuilding } from "@/cities/types";
import type { Padding } from "./camera";
import { lightsOn } from "./lights-layer";
import { MapLabel } from "./map-label";
import { useMap } from "./map-context";
import { Pin } from "./pin";
import { tintMap } from "./style";

type Props = {
  origin: LatLon;
  buildings: LinkedBuilding[];
  padding: Padding;
  /** Counts up while the lights come on, from 0 to 1. */
  progress: MotionValue<number>;
  /** The building whose name shows, from here or from the list in the panel. */
  pointedAt: LinkedBuilding | null;
  onPoint: (building: LinkedBuilding | null) => void;
  onGo: (building: LinkedBuilding) => void;
};

/** Milliseconds. By then whatever someone opened has come to rest. */
const QUIET = 800;

/** Sets the lights up ahead, because the graphics card takes a moment for that, which would show once everything moves. */
export function useLightsReady(isLikely: boolean) {
  const map = useMap();
  useEffect(() => {
    if (!map || !isLikely) return;
    const timer = setTimeout(() => lightsOn(map), QUIET);
    return () => clearTimeout(timer);
  }, [map, isLikely]);
}

/** The city at night, with every linked building switching its light on. */
export function Night({ origin, buildings, padding, progress, pointedAt, onPoint, onGo }: Props) {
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
    const lights = lightsOn(map);
    lights.show({ lat, lon }, buildings);
    tintMap(map, "night");

    const spread = animate(0, 1, {
      duration: still ? 0 : 1.8,
      delay: still ? 0 : 0.35,
      ease: [0.45, 0, 0.35, 1],
      onUpdate(share) {
        lights.spread(share);
        progress.set(share);
      },
    });

    return () => {
      spread.stop();
      lights.hide();
      tintMap(map, "day");
    };
  }, [map, lat, lon, buildings, still, progress]);

  useEffect(() => {
    if (!map) return;
    const canvas = map.getCanvas();
    const at = ({ point }: MapMouseEvent): LinkedBuilding | undefined => buildings[lightsOn(map).at(point) ?? -1];
    const point = (building?: LinkedBuilding) => {
      canvas.style.cursor = building ? "pointer" : "";
      onPoint(building ?? null);
    };
    const listeners = [
      map.on("mousemove", (event) => point(at(event))),
      map.on("mouseout", () => point()),
      map.on("click", (event) => {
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
