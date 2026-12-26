"use client";

import { useMemo } from "react";
import { type Found, onlyKind } from "@/features/changes/project-overview";
import { projectsHere } from "@/features/changes/projects-here";
import { useRemote } from "@/lib/use-remote";
import type { ViewState } from "@/lib/view-state";

/** Everything in the drawn area, or else around the address, sorted by what the screen does with it. */
export function useProjectsAround(view: ViewState | null) {
  const { city, place, area, distance = 0, kind, project } = view ?? {};
  // A spot without a name is one whose address is still being looked up.
  const nearby = city && place?.label ? `/api/${city.id}/nearby?lat=${place.lat}&lon=${place.lon}` : null;
  const found = useRemote<Found>(city && area ? `/api/${city.id}/area?corners=${area}` : nearby);
  const all = found.status === "ready" ? found.data.projects : undefined;

  /** What is planned at the address itself. It has a place of its own above the list of what is around. */
  const here = useMemo(() => (all && place && !place.isStreet && !area ? projectsHere(place, all) : []), [all, place, area]);
  // Whatever has no distance lies in the drawn area.
  const within = useMemo(() => (all ?? []).filter((p) => (p.distance ?? 0) <= distance && !here.includes(p)), [all, distance, here]);
  const shown = useMemo(() => onlyKind(within, kind), [within, kind]);
  const marked = useMemo(() => [...here, ...shown], [here, shown]);
  return { found, here, within, shown, marked, opened: all?.find(({ id }) => id === project) };
}
