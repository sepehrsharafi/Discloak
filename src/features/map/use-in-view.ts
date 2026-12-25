"use client";

import { useEffect } from "react";
import type { LatLon } from "@/cities/types";
import { type Padding, settle } from "./camera";
import { useMap } from "./map-context";

/** Air around a mark, so its name fits too. */
const AIR = 36;

/** Moves the map just enough that nothing covers this spot. */
export function useInView(spot: LatLon | undefined, { top, right, bottom, left }: Padding) {
  const map = useMap();
  const { lat, lon } = spot ?? {};

  useEffect(() => {
    if (!map || lat === undefined || lon === undefined) return;
    const { x, y } = map.project([lon, lat]);
    const beyond = (at: number, from: number, to: number) => Math.min(0, at - from) + Math.max(0, at - to);
    const by: [number, number] = [
      beyond(x, left + AIR, window.innerWidth - right - AIR),
      beyond(y, top + AIR, window.innerHeight - bottom - AIR),
    ];
    if (by[0] || by[1]) map.panBy(by, settle);
    // When the screen changes, the camera already moves by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, lat, lon]);
}
