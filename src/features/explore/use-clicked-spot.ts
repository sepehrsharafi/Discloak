"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { LatLon, Place } from "@/cities/types";

const MESSAGE_TIME = 3000;

/**
 * Looks up the address of a spot someone clicked, while the map is already on
 * its way there. Pass null when there is nothing to look up. Without an address
 * it calls `onMiss`, and says for a moment what went wrong.
 */
export function useClickedSpot(cityId: string, spot: LatLon | null, onFound: (place: Place) => void, onMiss: () => void) {
  const [missed, setMissed] = useState<{ at: LatLon; reason: string } | null>(null);
  const { lat, lon } = spot ?? {};
  const find = useEffectEvent(onFound);
  const miss = useEffectEvent(onMiss);

  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function lookUp(at: LatLon) {
      let reason = "No address here";
      try {
        const response = await fetch(`/api/${cityId}/place?lat=${at.lat}&lon=${at.lon}`, { signal });
        if (!response.ok) throw new Error(`Address lookup answered ${response.status}`);
        const place: Place | null = await response.json();
        if (place) return find(place);
      } catch {
        if (signal.aborted) return;
        reason = "The address lookup is not answering. Try again";
      }
      setMissed({ at, reason });
      miss();
    }

    lookUp({ lat, lon });
    return () => controller.abort();
  }, [cityId, lat, lon]);

  useEffect(() => {
    if (!missed) return;
    const timer = setTimeout(() => setMissed(null), MESSAGE_TIME);
    return () => clearTimeout(timer);
  }, [missed]);

  return missed;
}
