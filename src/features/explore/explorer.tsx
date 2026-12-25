"use client";

import { AnimatePresence, MotionConfig } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import { defaultCity } from "@/cities";
import { useMap } from "@/features/map/map-context";
import { MapStage } from "@/features/map/map-stage";
import type { Point } from "@/features/start/guide";
import { Start } from "@/features/start/start";
import { Block } from "./block";
import { BlockLoading } from "./block-loading";
import { viewHref } from "./view-state";

/** The start screen and the map are one continuous place, so they share one component. */
export function Explorer() {
  const atStart = usePathname() === "/";
  return (
    <MotionConfig reducedMotion="user">
      <MapStage covered={atStart}>
        <Screens atStart={atStart} />
      </MapStage>
    </MotionConfig>
  );
}

function Screens({ atStart }: { atStart: boolean }) {
  const router = useRouter();
  const map = useMap();
  const [city, setCity] = useState(defaultCity);
  const [departure, setDeparture] = useState<Point | null>(null);
  /** While the start screen opens. The map behind it shows the same photo, so the two line up. */
  const [opening, setOpening] = useState(false);
  const arrive = useCallback(() => setDeparture(null), []);

  return (
    <>
      {/* What to show is in the address, which only the browser knows. */}
      <Suspense fallback={<BlockLoading />}>
        {!atStart && <Block departure={departure} opening={opening} onArrive={arrive} />}
      </Suspense>
      <AnimatePresence onExitComplete={() => setOpening(false)}>
        {atStart && (
          <Start
            key="start"
            city={city}
            onCity={setCity}
            onChoose={(place, from, camera) => {
              // The map takes over exactly where the photo stands.
              if (camera) map?.jumpTo(camera);
              setDeparture(from);
              setOpening(true);
              router.push(viewHref({ city, place }));
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}
