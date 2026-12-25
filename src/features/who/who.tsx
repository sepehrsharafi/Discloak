"use client";

import type { MotionValue } from "motion/react";
import type { City, LinkedBuilding, LinkedBuildings } from "@/cities/types";
import { useRemote } from "@/lib/use-remote";
import { LinkedSection } from "./linked-section";
import { LobbyingSection } from "./lobbying-section";
import { OwnerName } from "./owner-name";
import { Section } from "./section";
import { useBackground } from "./use-background";

type Props = {
  city: City;
  subject: { address: string; lotId?: string };
  /** Whether the linked buildings are lit up, and how many of them so far, from 0 to 1. */
  lights: { on: boolean; progress: MotionValue<number> };
  onLights: (on: boolean) => void;
  onPoint: (building: LinkedBuilding | null) => void;
  onGo: (building: LinkedBuilding) => void;
};

/** The part of an open project or address that says who owns it, what else is theirs, and who they lobbied. */
export function Who({ city, subject, lights, onLights, onPoint, onGo }: Props) {
  const { address, lotId } = subject;
  const { owner, known, lobbying } = useBackground({ cityId: city.id, supports: city.supports, address, lotId });
  // Private owners get no further lookups at all.
  const linked = useRemote<LinkedBuildings | null>(known ? `/api/${city.id}/linked?lot=${lotId}` : null);

  return (
    <div className="divide-y divide-line border-t border-line *:py-5 *:last:pb-2">
      <Section title="Who's behind it">
        {city.supports.owners ? (
          <OwnerName owner={owner} hasLot={Boolean(lotId)} />
        ) : (
          <p>{city.name} does not publish who owns a building.</p>
        )}
      </Section>
      {known && <LinkedSection linked={linked} lights={lights} onLights={onLights} onPoint={onPoint} onGo={onGo} />}
      {lobbying && <LobbyingSection lobbying={lobbying} />}
    </div>
  );
}
