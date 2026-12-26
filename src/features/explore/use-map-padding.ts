"use client";

import { useMemo } from "react";
import type { Padding } from "@/features/map/camera";
import { useMedia, useWideScreen } from "@/lib/use-media";
import { sheetHeights, useScreenHeight } from "./panel";

/** The search field on top of the map. */
const FIELD = 72;
/** A phone on its side has hardly any room left. The map then goes on underneath the sheet, or nothing would fit. */
const LEAST_MAP = 120;

/** How much of the map the sheet covers on a phone, with a little air above it. */
export const sheetPadding = (screen: number) => Math.max(0, Math.min(sheetHeights(screen).peek + 16, screen - FIELD - LEAST_MAP));

/** How much of the map the panel, the search field and the buttons cover. */
export function useMapPadding(): Padding {
  const wide = useWideScreen();
  /** Where the panel gets its full width. Matches Tailwind's `lg`. */
  const roomy = useMedia("(width >= 64rem)");
  const bottom = sheetPadding(useScreenHeight());
  return useMemo(
    () => (wide ? { top: 40, right: 40, bottom: 120, left: roomy ? 488 : 400 } : { top: FIELD, right: 16, bottom, left: 16 }),
    [wide, roomy, bottom],
  );
}
