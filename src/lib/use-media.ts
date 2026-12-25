"use client";

import { useSyncExternalStore } from "react";

export function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const list = matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => matchMedia(query).matches,
    () => true,
  );
}

/** The panel sits beside the map from this width on. Matches Tailwind's `md`. */
export const useWideScreen = () => useMedia("(width >= 48rem)");
