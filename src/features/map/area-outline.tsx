"use client";

import { useEffect, useEffectEvent } from "react";
import type { LatLon } from "@/cities/types";
import type { Bounds } from "@/lib/geo";
import { cameraFor, type Padding, settle } from "./camera";
import { useMap } from "./map-context";
import { addOutline, drawOutline, type Look, styleOutline } from "./outline";

const AREA = "area";

type Props = {
  corners: LatLon[];
  /** What the map shows while the area is open, and what it goes back to afterwards. */
  home: Bounds;
  before: Bounds;
  padding: Padding;
  look: Look;
};

/** The area someone drew, in place of the circle around the address. */
export function AreaOutline({ corners, home, before, padding, look }: Props) {
  const map = useMap();

  const goTo = useEffectEvent((bounds: Bounds) => {
    const camera = map && cameraFor(map, bounds, padding);
    if (camera) map.easeTo({ ...camera, ...settle });
  });
  const goBack = useEffectEvent(() => goTo(before));

  useEffect(() => goTo(home), [map, home, padding]);
  useEffect(() => () => goBack(), []);

  useEffect(() => {
    if (!map) return;
    addOutline(map, AREA);
    drawOutline(map, AREA, [...corners, corners[0]].map(({ lat, lon }) => [lon, lat]));
    return () => {
      // The map itself may be gone by now, together with this screen.
      if (map.style) drawOutline(map, AREA, null);
    };
  }, [map, corners]);

  useEffect(() => {
    if (map) styleOutline(map, AREA, look);
  }, [map, look]);

  return null;
}
