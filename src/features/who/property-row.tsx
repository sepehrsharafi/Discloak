"use client";

import type { City, ListedProject, Owner, Place } from "@/cities/types";
import { Icon } from "@/components/icon";
import { YouDot } from "@/components/you-dot";
import { kindLabels, stageLabel } from "@/lib/describe";
import { sizeOf } from "@/lib/size";
import { type Remote, useRemote } from "@/lib/use-remote";

type Props = {
  city: City;
  place: Place;
  /** What is planned at this address, if anything. Undefined until that is known. */
  project?: ListedProject | null;
  onOpen: () => void;
};

/**
 * The searched address itself, before everything around it. Says at once what
 * is going on there and who owns it, and leads to the rest. Pink, like its dot.
 */
export function PropertyRow({ city, place, project, onOpen }: Props) {
  const owner = useRemote<Owner | null>(city.supports.owners && place.lotId ? `/api/${city.id}/owner?lot=${place.lotId}` : null);
  const size = project && sizeOf(project);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="grid w-full grid-cols-[2.5rem_1fr_auto] items-center gap-x-3 rounded-2xl bg-pink/10 px-4 py-3 text-left transition-colors duration-200 hover:bg-pink/15"
    >
      <YouDot className="mx-auto" />
      <span className="min-w-0">
        <span className="block truncate font-semibold">
          {project ? `${kindLabels[project.kind]}${size ? `, ${size.value} ${size.unit}` : ""}` : project === null ? "No projects at this address" : "This address"}
        </span>
        <span className="block truncate text-small text-quiet">
          {[project && stageLabel(project), ownerText(owner)].filter(Boolean).join(". ") || "Take a closer look"}
        </span>
      </span>
      <Icon name="down" className="size-4 -rotate-90 text-quiet" />
    </button>
  );
}

function ownerText(owner: Remote<Owner | null>) {
  if (owner.status === "loading") return "Looking up the owner…";
  if (owner.status !== "ready" || !owner.data) return undefined;
  return owner.data.kind === "private" ? "Privately owned" : `Owned by ${owner.data.name}`;
}
