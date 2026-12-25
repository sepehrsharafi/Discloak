"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { button } from "@/components/button";
import { Icon } from "@/components/icon";
import type { Bounds } from "@/lib/geo";
import { snap } from "@/lib/motion";
import { cameraFor, type Padding, settle } from "./camera";
import { useMap } from "./map-context";

type Props = { home: Bounds; label: string; padding: Padding };

/** Appears once someone has moved the map away from the circle or the drawn area, and brings it back. */
export function Recenter({ home: bounds, label, padding }: Props) {
  const map = useMap();
  const [away, setAway] = useState(false);

  useEffect(() => {
    if (!map) return;
    const moves = map.on("moveend", () => {
      const home = cameraFor(map, bounds, padding);
      const point = map.project([(bounds.west + bounds.east) / 2, (bounds.south + bounds.north) / 2]);
      const middle = {
        x: (padding.left + window.innerWidth - padding.right) / 2,
        y: (padding.top + window.innerHeight - padding.bottom) / 2,
      };
      const moved = Math.hypot(point.x - middle.x, point.y - middle.y) > 120;
      const zoomed = Math.abs(map.getZoom() - (home?.zoom ?? 0)) > 0.8;
      setAway(moved || zoomed);
    });
    return () => moves.unsubscribe();
  }, [map, bounds, padding]);

  return (
    <AnimatePresence>
      {away && (
        <motion.button
          type="button"
          aria-label={`Back to ${label}`}
          onClick={() => {
            const home = map && cameraFor(map, bounds, padding);
            if (home) map.easeTo({ ...home, ...settle });
          }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={snap}
          className={button("primary", "pointer-events-auto shadow-lg shadow-midnight/25 max-md:w-11 max-md:px-0 md:h-14")}
        >
          <Icon name="target" />
          <span className="max-md:sr-only">Recenter</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
