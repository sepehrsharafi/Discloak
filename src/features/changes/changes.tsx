"use client";

import { memo } from "react";
import type { City, ListedProject, ProjectKind } from "@/cities/types";
import { DataNote } from "@/components/data-note";
import { Notice } from "@/components/notice";
import { PanelLoading } from "@/features/explore/panel-loading";
import { type Distance, distances } from "@/features/explore/view-state";
import type { Remote } from "@/lib/use-remote";
import { DistanceControl } from "./distance-control";
import { KindFilter } from "./kind-filter";
import { ProjectList } from "./project-list";

/** `total` is set for a drawn area, and higher than what is listed when that is too much to show. */
export type Found = { syncedAt: string; projects: ListedProject[]; total?: number };

type Props = {
  city: City;
  found: Remote<Found>;
  /** Everything within the distance, or in the drawn area, except for the address itself. */
  within: ListedProject[];
  /** Whether something is planned at the address itself. */
  isBusyHere: boolean;
  /** The part of it that is listed and on the map. */
  shown: ListedProject[];
  distance: Distance;
  /** The drawn area, if there is one. */
  area?: string;
  kind?: ProjectKind;
  cameFrom?: string;
  highlighted: string | null;
  onHighlight: (id: string | null) => void;
  onOpen: (id: string) => void;
  onDistance: (distance: Distance) => void;
  onKind: (kind: ProjectKind | undefined) => void;
  onDraw: () => void;
};

/** On a phone it stays underneath whatever someone opens, where it should not cost anything. */
export const Changes = memo(function Changes({
  city, found, within, isBusyHere, shown, distance, area, kind, cameFrom, highlighted, onHighlight, onOpen, onDistance, onKind, onDraw,
}: Props) {
  if (found.status === "failed") {
    return (
      <Notice title="The project list did not load." action={{ label: "Try again", onClick: found.retry }}>
        Your connection may have dropped for a moment.
      </Notice>
    );
  }
  if (found.status !== "ready") return <PanelLoading label="Loading what's changing" />;

  const { total = 0, projects } = found.data;
  if (total > projects.length) {
    return (
      <Notice title={`${total.toLocaleString("en-US")} projects in this area.`} action={{ label: "Draw a smaller one", onClick: onDraw }}>
        That is too many to show at once.
      </Notice>
    );
  }

  if (within.length === 0 && area) {
    return (
      <Notice title="All quiet in this area." action={{ label: "Draw another one", onClick: onDraw }}>
        Nothing is being built, torn down or converted here right now.
      </Notice>
    );
  }
  if (within.length === 0) {
    const wider = distances.find((next) => next > distance && projects.some((p) => p.distance !== undefined && p.distance <= next));
    return (
      <div className="space-y-6">
        <Notice
          title={isBusyHere ? `Nothing else within ${distance} m.` : `All quiet within ${distance} m.`}
          action={wider && { label: `Look within ${wider} m`, onClick: () => onDistance(wider) }}
        >
          {isBusyHere ? "This address is the only one with a project." : "Nothing is being built, torn down or converted here right now."}
        </Notice>
        <DistanceControl value={distance} onChange={onDistance} />
      </div>
    );
  }

  return (
    <div className="space-y-5 motion-safe:animate-arrive">
      {/* The counts come first: they are the answer, and all a closed sheet has room for. */}
      <KindFilter
        projects={within}
        // A kind that is missing at this distance shows everything instead of nothing.
        value={within.some((project) => project.kind === kind) ? kind : undefined}
        onChange={onKind}
      />
      {!area && <DistanceControl value={distance} onChange={onDistance} />}
      <ProjectList
        projects={shown}
        highlighted={highlighted}
        cameFrom={cameFrom}
        onHighlight={onHighlight}
        onOpen={onOpen}
      />
      <DataNote city={city} syncedAt={found.data.syncedAt} />
    </div>
  );
});
