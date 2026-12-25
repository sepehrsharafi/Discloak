"use client";

import type { LatLon } from "@/cities/types";
import { MapLabel } from "./map-label";
import { Pin } from "./pin";

/** Marks a click that led nowhere, and says why. */
export function Miss({ at, children }: { at: LatLon; children: string }) {
  return (
    <Pin lat={at.lat} lon={at.lon} className="pointer-events-none z-5">
      <span className="block size-3.5 rounded-full border-3 border-pink opacity-60" />
      <MapLabel above={18}>
        <span role="status">{children}</span>
      </MapLabel>
    </Pin>
  );
}
