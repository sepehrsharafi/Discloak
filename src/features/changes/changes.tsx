"use client";

import { type ComponentProps, memo } from "react";
import { Notice } from "@/components/notice";
import { type Distance, distances } from "@/lib/view-state";
import { DistanceControl } from "./distance-control";
import { ProjectOverview } from "./project-overview";

const QUIET = "Nothing is being built, torn down or converted here right now.";

/** For a drawn area without any projects. */
export const QuietArea = ({ onDraw }: { onDraw: () => void }) => (
  <Notice title="All quiet in this area." action={{ label: "Draw another one", onClick: onDraw }}>
    {QUIET}
  </Notice>
);

type Props = Omit<ComponentProps<typeof ProjectOverview>, "smaller" | "empty" | "children"> & {
  /** Whether something is planned at the address itself. */
  isBusyHere: boolean;
  distance: Distance;
  onDistance: (distance: Distance) => void;
  /** The drawn area, if there is one. */
  area?: string;
  onDraw: () => void;
};

/** What is going on around an address, or in a drawn area. On a phone it stays underneath whatever someone opens, where it should not cost anything. */
export const Changes = memo(function Changes({ isBusyHere, distance, onDistance, area, onDraw, ...overview }: Props) {
  const control = !area && <DistanceControl value={distance} onChange={onDistance} />;
  const all = overview.found.status === "ready" ? overview.found.data.projects : [];
  const wider = distances.find((next) => next > distance && all.some((p) => p.distance !== undefined && p.distance <= next));
  const empty = area ? (
    <QuietArea onDraw={onDraw} />
  ) : (
    <div className="space-y-6">
      <Notice
        title={isBusyHere ? `Nothing else within ${distance} m.` : `All quiet within ${distance} m.`}
        action={wider && { label: `Look within ${wider} m`, onClick: () => onDistance(wider) }}
      >
        {isBusyHere ? "This address is the only one with a project." : QUIET}
      </Notice>
      {control}
    </div>
  );
  return (
    <ProjectOverview {...overview} smaller={{ label: "Draw a smaller one", onClick: onDraw }} empty={empty}>
      {control}
    </ProjectOverview>
  );
});
