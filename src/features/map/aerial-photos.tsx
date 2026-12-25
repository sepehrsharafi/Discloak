"use client";

import { type MotionValue, useMotionValueEvent } from "motion/react";
import { useCallback, useEffect } from "react";
import type { AerialPhoto } from "@/cities/types";
import { useMap } from "./map-context";

const PREFIX = "photo-";
const layerId = (photo: AerialPhoto) => `${PREFIX}${photo.tileUrl}`;
const FADE = 400;

type Props = {
  /** Oldest first. */
  years: AerialPhoto[];
  /** Where the time slider stands, counted in photos. In between, two photos mix. */
  position: MotionValue<number>;
  visible: boolean;
  /** Whether the time slider is open. Without it only the newest photo shows, and only that one loads. */
  sliding?: boolean;
};

/** Aerial photos laid over the map, stacked from oldest to newest. */
export function AerialPhotos({ years, position, visible, sliding = false }: Props) {
  const map = useMap();

  const mix = useCallback(
    (at: number, fade: number) => {
      if (!map) return;
      years.forEach((photo, index) => {
        const id = layerId(photo);
        // Neighbors of the slider load ahead, which is what makes dragging feel instant.
        const needed =
          visible &&
          (sliding ? index >= Math.floor(at) - 2 && index <= Math.ceil(at) + 2 : index === years.length - 1);
        if (!map.getSource(id)) {
          if (!needed) return;
          map.addSource(id, {
            type: "raster", tiles: [photo.tileUrl], tileSize: 256, maxzoom: photo.maxZoom,
          });
          const above = years.slice(index + 1).map(layerId).find((layer) => map.getLayer(layer));
          map.addLayer(
            { id, type: "raster", source: id, paint: { "raster-opacity": 0, "raster-fade-duration": 0 } },
            above ?? (map.getLayer("spot-veil") ? "spot-veil" : "house-number"),
          );
        }
        // Older photos stay solid underneath, so tiles still on their way never show the map.
        const shown = sliding ? Math.min(1, Math.max(0, at - index + 1)) : 1;
        map.setPaintProperty(id, "raster-opacity-transition", { duration: fade });
        map.setPaintProperty(id, "raster-opacity", needed ? shown : 0);
        // See-through photos still load, so the ones not needed are switched off, once they have faded out.
        if (needed || fade === 0) map.setLayoutProperty(id, "visibility", needed ? "visible" : "none");
      });
    },
    [map, years, visible, sliding],
  );

  // Photos of the city someone just left would only keep asking for tiles that do not exist here.
  useEffect(() => {
    const ours = new Set(years.map(layerId));
    for (const id of map?.getLayersOrder() ?? []) {
      if (id.startsWith(PREFIX) && !ours.has(id)) map?.setLayoutProperty(id, "visibility", "none");
    }
  }, [map, years]);

  useEffect(() => {
    mix(position.get(), FADE);
    const faded = setTimeout(() => mix(position.get(), 0), FADE);
    return () => clearTimeout(faded);
  }, [mix, position]);

  useMotionValueEvent(position, "change", (at) => mix(at, 0));

  return null;
}
