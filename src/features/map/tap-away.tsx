"use client";

import { useEffect } from "react";
import { useMap } from "./map-context";

/** While something covers a part of the map, a tap on the rest of it only puts that away. */
export function TapAway({ onTap }: { onTap: () => void }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const taps = map.on("click", ({ originalEvent }) => {
      // Marks lie inside the map's element too, and have clicks of their own.
      if (originalEvent.target === map.getCanvas()) onTap();
    });
    return () => taps.unsubscribe();
  }, [map, onTap]);

  return null;
}
