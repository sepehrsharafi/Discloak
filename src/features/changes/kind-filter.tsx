"use client";

import { motion } from "motion/react";
import { RadioGroup } from "radix-ui";
import { memo } from "react";
import type { ListedProject, ProjectKind } from "@/cities/types";
import { KindGlyph } from "@/components/kind-glyph";
import { kinds } from "@/lib/view-state";
import { snap } from "@/lib/motion";

const EVERY_KIND = "all";
const labels: Record<ProjectKind, string> = {
  new_building: "New",
  conversion: "Conversions",
  demolition: "Demolitions",
};

type Props = {
  projects: ListedProject[];
  value?: ProjectKind;
  onChange: (kind: ProjectKind | undefined) => void;
};

/** How many there are of each kind, what its mark on the map looks like, and a way to see only those. */
export const KindFilter = memo(function KindFilter({ projects, value, onChange }: Props) {
  const options = [
    { id: EVERY_KIND, label: "All", count: projects.length },
    ...kinds.map((kind) => ({
      id: kind,
      kind,
      label: labels[kind],
      count: projects.filter((project) => project.kind === kind).length,
    })),
  ];
  const selected = value && projects.some(({ kind }) => kind === value) ? value : EVERY_KIND;
  return (
    <RadioGroup.Root
      aria-label="Show"
      value={selected}
      onValueChange={(next) => onChange(kinds.find((kind) => kind === next))}
      className="flex"
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.id}
          value={option.id}
          disabled={option.count === 0}
          className="relative flex-1 rounded-2xl px-3 py-2.5 text-left disabled:opacity-40"
        >
          {option.id === selected && (
            <motion.span layoutId="kind" transition={snap} className="absolute inset-0 rounded-2xl bg-wash" />
          )}
          <span className="relative flex items-center gap-1.5 text-lead font-semibold">
            {"kind" in option && <KindGlyph kind={option.kind} />}
            {option.count}
          </span>
          <span className="relative block text-small text-quiet">{option.label}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
});
