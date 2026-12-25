"use client";

import { clsx } from "clsx";
import { memo, useState } from "react";
import type { ListedProject } from "@/cities/types";
import { KindGlyph } from "@/components/kind-glyph";
import { kindLabels } from "@/lib/describe";
import { sizeOf } from "@/lib/size";
import { MapLabel } from "./map-label";
import { Pin } from "./pin";

type Props = {
  projects: ListedProject[];
  /** How far the circle reaches. */
  distance: number;
  highlighted: string | null;
  onHighlight: (id: string | null) => void;
  onOpen: (id: string) => void;
};

/** How long after the first mark the last one appears, in seconds. */
const SPREAD = 0.55;

/**
 * Area grows with floors, so the eye compares fairly. The floors of a converted
 * building were there before, so those grow more slowly.
 */
const markSize = ({ kind, floors = 1 }: ListedProject) =>
  Math.round(11 + Math.sqrt(floors) * (kind === "new_building" ? 3.4 : 1.7));

/** New buildings lie on top of the rest, the highlighted one on top of all, even the pink dot. */
const layerOf = ({ kind }: ListedProject, active: boolean) =>
  active ? "z-5" : kind === "new_building" ? "z-2" : "z-1";

/** One mark per project. They appear as the circle opens past them, or one after the other in a drawn area. */
export const ProjectMarks = memo(function ProjectMarks({ projects, distance, highlighted, onHighlight, onOpen }: Props) {
  return projects.map((project, index) => (
    <Mark
      key={project.id}
      project={project}
      active={highlighted === project.id}
      wait={highlighted ? 0 : (project.distance === undefined ? index / projects.length : project.distance / distance) * SPREAD}
      onHighlight={onHighlight}
      onOpen={onOpen}
    />
  ));
});

type MarkProps = Pick<Props, "onHighlight" | "onOpen"> & { project: ListedProject; active: boolean; /** Seconds until it appears. */ wait: number };

const Mark = memo(
  function Mark({ project, active, wait, onHighlight, onOpen }: MarkProps) {
    // It only appears once, whatever happens to the others later.
    const [animationDelay] = useState(`${wait}s`);
    const { id, lat, lon, kind, address } = project;
    const size = markSize(project);
    const height = sizeOf(project);
    return (
      <Pin lat={lat} lon={lon} className={layerOf(project, active)}>
        <button
          type="button"
          aria-label={`${kindLabels[kind]}, ${address}`}
          // The list offers the same projects to the keyboard, in order.
          tabIndex={-1}
          onClick={() => onOpen(id)}
          onPointerEnter={() => onHighlight(id)}
          onPointerLeave={() => onHighlight(null)}
          style={{ width: size, height: size, animationDelay }}
          className={clsx(
            // Small marks are easier to hit than they look.
            "relative block rounded-full after:absolute after:-inset-2 after:rounded-full shadow-[0_0_0_2px_#fff,0_4px_12px_rgb(12_13_43/0.35)]",
            // Plain CSS, because hundreds of them can appear at the same moment.
            "transition-[scale] duration-450 ease-snap motion-safe:animate-pop motion-reduce:transition-none",
            active && "scale-135",
          )}
        >
          <KindGlyph kind={kind} className="size-full" />
        </button>
        {active && (
          <MapLabel above={size * 0.7 + 8}>
            {address}
            {height && `, ${height.value} ${height.unit}`}
          </MapLabel>
        )}
      </Pin>
    );
  },
  // Only a new mark cares how long it has to wait.
  (before, now) =>
    before.project === now.project && before.active === now.active && before.onHighlight === now.onHighlight && before.onOpen === now.onOpen,
);
