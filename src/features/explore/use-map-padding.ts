"use client";

import { useMemo } from "react";
import type { Padding } from "@/features/map/camera";
import { useMedia, useWideScreen } from "@/lib/use-media";
import { sheetHeights, useScreenHeight } from "./panel";

/** How much of the map the panel, the search field and the buttons cover. */
export function useMapPadding(): Padding {
  const wide = useWideScreen();
  /** Where the panel gets its full width. Matches Tailwind's `lg`. */
  const roomy = useMedia("(width >= 64rem)");
  const { peek } = sheetHeights(useScreenHeight());
  return useMemo(
    () =>
      wide
        ? { top: 40, right: 40, bottom: 120, left: roomy ? 488 : 400 }
        : { top: 72, right: 16, bottom: peek + 16, left: 16 },
    [wide, roomy, peek],
  );
}
