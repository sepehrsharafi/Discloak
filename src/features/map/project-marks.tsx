"use client";

import { motion } from "motion/react";
import type { ListedProject } from "@/cities/types";
import { KindGlyph } from "@/components/kind-glyph";
import { kindLabels } from "@/lib/describe";
import { sizeOf } from "@/lib/size";
import { snap } from "@/lib/motion";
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
export function ProjectMarks({ projects, distance, highlighted, onHighlight, onOpen }: Props) {
  return projects.map((project, index) => {
    const { id, lat, lon, kind, address } = project;
    const active = highlighted === id;
    const size = markSize(project);
    const height = sizeOf(project);
    return (
      <Pin key={id} lat={lat} lon={lon} className={layerOf(project, active)}>
        <motion.button
          type="button"
          aria-label={`${kindLabels[kind]}, ${address}`}
          // The list offers the same projects to the keyboard, in order.
          tabIndex={-1}
          onClick={() => onOpen(id)}
          onPointerEnter={() => onHighlight(id)}
          onPointerLeave={() => onHighlight(null)}
          style={{ width: size, height: size }}
          initial={{ scale: 0 }}
          animate={{ scale: active ? 1.35 : 1 }}
          transition={highlighted ? snap : { ...snap, delay: (project.distance === undefined ? index / projects.length : project.distance / distance) * 0.55 }}
          // Small marks are easier to hit than they look.
          className="relative block rounded-full after:absolute after:-inset-2 after:rounded-full shadow-[0_0_0_2px_#fff,0_4px_12px_rgb(12_13_43/0.35)]"
        >
          <KindGlyph kind={kind} className="size-full" />
        </motion.button>
        {active && (
          <MapLabel above={size * 0.7 + 8}>
            {address}
            {height && `, ${height.value} ${height.unit}`}
          </MapLabel>
        )}
      </Pin>
    );
  });
}
