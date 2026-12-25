"use client";

import { type ReactNode, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { LatLon } from "@/cities/types";
import { useMap } from "./map-context";
import { pinsOn } from "./pin-layer";

type Props = LatLon & { className?: string; children: ReactNode };

/**
 * Holds its children to a place on the map. They live inside the map's own
 * element, so scrolling and dragging on top of them still moves the map.
 */
export function Pin({ lat, lon, className = "", children }: Props) {
  const map = useMap();
  const pin = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (map && pin.current) return pinsOn(map).hold(pin.current, { lat, lon });
  }, [map, lat, lon]);

  if (!map) return null;
  return createPortal(
    <div ref={pin} className={`absolute top-0 left-0 ${className}`}>
      <div className="w-max -translate-1/2">{children}</div>
    </div>,
    pinsOn(map).element,
  );
}
