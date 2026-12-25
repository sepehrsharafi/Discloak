"use client";

import { type MotionValue, useMotionValueEvent } from "motion/react";
import { useRef, useState } from "react";
import type { LinkedBuilding, LinkedBuildings } from "@/cities/types";
import { button } from "@/components/button";
import { RollingNumber } from "@/components/rolling-number";
import { SourceLink } from "@/components/source-link";
import type { Remote } from "@/lib/use-remote";
import { Loading, NotAnswering, Section } from "./section";

const TITLE = "Linked buildings";
/** From here on, a shared office probably belongs to a manager. */
const MANY = 100;
const SHORT_LIST = 6;
/** City agencies hold thousands of lots. The map shows them all, the list does not. */
const LONGEST_LIST = 200;

type Props = {
  linked: Remote<LinkedBuildings | null>;
  lights: { on: boolean; progress: MotionValue<number> };
  onLights: (on: boolean) => void;
  onPoint: (building: LinkedBuilding | null) => void;
  onGo: (building: LinkedBuilding) => void;
};

export function LinkedSection({ linked, lights, onLights, onPoint, onGo }: Props) {
  if (linked.status === "failed") {
    return (
      <Section title={TITLE}>
        <NotAnswering what="The building registrations" onRetry={linked.retry} />
      </Section>
    );
  }
  if (linked.status !== "ready") {
    return (
      <Section title={TITLE}>
        <Loading />
      </Section>
    );
  }
  if (!linked.data?.buildings.length) {
    return (
      <Section title={TITLE}>
        <p>No other buildings are linked to this owner in the city&apos;s records.</p>
      </Section>
    );
  }

  const { buildings, reason, sourceUrl } = linked.data;
  const sameOffice = reason === "same_office";
  const one = buildings.length === 1;
  return (
    <Section title={TITLE}>
      <p className="text-lead font-medium">
        <span className={lights.on ? "text-yellow" : undefined}>
          <LitCount lights={lights} total={buildings.length} />
        </span>{" "}
        other {one ? "building shares" : "buildings share"} this owner&apos;s{" "}
        {sameOffice ? "office address" : "name"}.
      </p>
      <button type="button" onClick={() => onLights(!lights.on)} className={button("linked", "mt-4 w-full")}>
        {lights.on ? "Hide them from the map" : `Show ${one ? "it" : `all ${buildings.length.toLocaleString("en-US")}`} on the map`}
      </button>
      {lights.on && <AddressList buildings={buildings} onPoint={onPoint} onGo={onGo} />}
      <p className="mt-4 text-small text-quiet">
        Linked does not mean owned.{" "}
        {sameOffice && buildings.length > MANY && "This office may belong to a manager or law firm that works for many owners. "}
        From <SourceLink href={sourceUrl}>{sameOffice ? "city registrations" : "public land records"}</SourceLink>
      </p>
    </Section>
  );
}

/** Milliseconds. The digits take longer than this to roll, so nobody sees that they get a new goal only now and then. */
const NEXT_COUNT = 150;

/** Counts along while the lights come on. */
function LitCount({ lights, total }: Pick<Props, "lights"> & { total: number }) {
  const [lit, setLit] = useState(() => Math.round(lights.progress.get() * total));
  const countedAt = useRef(0);
  useMotionValueEvent(lights.progress, "change", (share) => {
    const now = performance.now();
    if (share > 0 && share < 1 && now - countedAt.current < NEXT_COUNT) return;
    countedAt.current = now;
    setLit(Math.round(share * total));
  });
  return <RollingNumber value={lights.on ? lit : total} />;
}

type ListProps = Pick<Props, "onPoint" | "onGo"> & { buildings: LinkedBuilding[] };

/** Pointing at an address shows it on the map, pressing it goes there. */
function AddressList({ buildings, onPoint, onGo }: ListProps) {
  const [all, setAll] = useState(false);
  const listed = buildings.slice(0, all ? LONGEST_LIST : SHORT_LIST);
  const rest = buildings.length - listed.length;
  return (
    <>
      <ul className="-mx-3 mt-4">
        {listed.map((building) => (
          <li key={building.lotId}>
            <button
              type="button"
              onClick={() => onGo(building)}
              onPointerEnter={() => onPoint(building)}
              onPointerLeave={() => onPoint(null)}
              onFocus={() => onPoint(building)}
              onBlur={() => onPoint(null)}
              className="flex w-full items-baseline justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-wash"
            >
              <span className="truncate font-medium">{building.address}</span>
              <span className="shrink-0 text-small text-quiet">{building.district}</span>
            </button>
          </li>
        ))}
      </ul>
      {rest > 0 &&
        (all ? (
          <p className="mt-2 text-small text-quiet">and {rest.toLocaleString("en-US")} more on the map</p>
        ) : (
          <button type="button" onClick={() => setAll(true)} className={button("secondary", "mt-2 w-full")}>
            List all addresses
          </button>
        ))}
    </>
  );
}
