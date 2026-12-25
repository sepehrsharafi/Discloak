"use client";

import { clsx } from "clsx";
import { memo, useEffect, useRef } from "react";
import type { ListedProject } from "@/cities/types";
import { Icon } from "@/components/icon";
import { KindGlyph } from "@/components/kind-glyph";
import { homesText, kindLabels, stageLabel } from "@/lib/describe";
import { sizeOf } from "@/lib/size";

type Props = {
  projects: ListedProject[];
  highlighted: string | null;
  /** The project someone just came back from, to carry on where they were. */
  cameFrom?: string;
  onHighlight: (id: string | null) => void;
  onOpen: (id: string) => void;
};

export function ProjectList({ projects, highlighted, cameFrom, ...rest }: Props) {
  return (
    <ul className="space-y-2">
      {projects.map((project) => (
        <ProjectRow
          key={project.id}
          project={project}
          highlighted={project.id === highlighted}
          startsHere={project.id === cameFrom}
          {...rest}
        />
      ))}
    </ul>
  );
}

type RowProps = Pick<Props, "onHighlight" | "onOpen"> & { project: ListedProject; highlighted: boolean; startsHere: boolean };

const ProjectRow = memo(function ProjectRow({ project, highlighted, startsHere, onHighlight, onOpen }: RowProps) {
  const row = useRef<HTMLButtonElement>(null);
  const { id, kind, address, homes, distance } = project;
  const size = sizeOf(project);

  useEffect(() => {
    if (!startsHere) return;
    row.current?.scrollIntoView({ block: "nearest" });
    row.current?.focus({ preventScroll: true });
    // Only when the list comes back, not each time something else opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <li onPointerEnter={() => onHighlight(id)} onPointerLeave={() => onHighlight(null)}>
      <button
        ref={row}
        type="button"
        onClick={() => onOpen(id)}
        onFocus={() => onHighlight(id)}
        onBlur={() => onHighlight(null)}
        className={clsx(
          "grid w-full scroll-my-6 grid-cols-[2.5rem_1fr_auto_auto] items-center gap-x-3 rounded-2xl p-4 text-left transition-colors duration-200",
          highlighted ? "bg-line" : "bg-wash hover:bg-line/70",
        )}
      >
        <span className="text-center">
          {size ? (
            <>
              <span className={clsx("block font-display", size.value > 99 ? "text-lead" : "text-title")}>{size.value}</span>
              <span className="block text-small text-quiet">{size.unit}</span>
            </>
          ) : (
            <KindGlyph kind={kind} className="mx-auto size-5" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">{address}</span>
          <span className="flex items-center gap-1.5 text-small text-quiet">
            {size && <KindGlyph kind={kind} className="size-2.5" />}
            {kindLabels[kind]}
            {size?.unit.startsWith("floor") && homes ? `, ${homesText(homes)}` : ""}
          </span>
          <span className="block text-small text-quiet">{stageLabel(project)}</span>
        </span>
        <span className="text-small text-quiet">{distance !== undefined && `${distance} m`}</span>
        <Icon name="down" className="size-4 -rotate-90 text-quiet" />
      </button>
    </li>
  );
});
