"use client";

import { MotionConfig } from "motion/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { defaultCity } from "@/cities";
import type { LatLon } from "@/cities/types";
import { centeredOn, middleOf, prepare } from "@/features/map/camera";
import { useMap, useMapFailed } from "@/features/map/map-context";
import { MapStage } from "@/features/map/map-stage";
import { Start } from "@/features/start/start";
import { Block } from "./block";
import { BlockLoading } from "./block-loading";
import { Browse } from "./browse";
import { type Arrival, DOT_TIME, type Journey, LONGEST_WAIT, NEIGHBORHOOD, startOf } from "@/lib/journey";
import { TravelingDot, Waiting } from "./traveling-dot";
import { useMapPadding } from "./use-map-padding";
import { browseHref, readBrowsedCity, readDrawnArea, viewHref } from "@/lib/view-state";

/** The start screen and the map are one continuous place, so they share one component. */
export function Explorer() {
  const atStart = usePathname() === "/";
  /** The map is heavy, so it lets the photos of the start screen go first. Once wanted, it stays. */
  const [mapWanted, setMapWanted] = useState(!atStart);
  if (!atStart && !mapWanted) setMapWanted(true);
  const wantMap = useCallback(() => setMapWanted(true), []);
  return (
    <MotionConfig reducedMotion="user">
      <MapStage covered={atStart} wanted={mapWanted}>
        <Screens atStart={atStart} wantMap={wantMap} />
      </MapStage>
    </MotionConfig>
  );
}

function Screens({ atStart, wantMap }: { atStart: boolean; wantMap: () => void }) {
  const router = useRouter();
  const map = useMap();
  const mapFailed = useMapFailed();
  const padding = useMapPadding();
  const [city, setCity] = useState(defaultCity);
  /** The address someone is about to choose, if any. */
  const [aim, setAim] = useState<LatLon | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  /** Every return to the start screen gets a new one, with its cloak closed. */
  const [visit, setVisit] = useState({ atStart, count: 0 });
  if (visit.atStart !== atStart) {
    setVisit({ atStart, count: visit.count + Number(atStart) });
    if (atStart) setJourney(null);
  }

  // So that the map answers at once, also on a slow connection.
  useEffect(() => {
    if (atStart) router.prefetch(browseHref(defaultCity));
  }, [atStart, router]);

  const leaving = journey !== null;
  const step = useCallback((changes: Partial<Journey>) => setJourney((now) => now && { ...now, ...changes }), []);
  // The map waits where it will probably open, so most of it is there by then.
  const waitsAt = aim ?? startOf(city);
  useEffect(() => {
    if (!map || !atStart || leaving) return;
    const drawing = prepare(map, centeredOn(waitsAt, NEIGHBORHOOD, padding), waitsAt, () => {});
    return () => drawing.unsubscribe();
  }, [map, atStart, leaving, waitsAt, padding]);

  const drawn = useCallback(() => step({ drawn: true }), [step]);
  const arrive = useCallback(() => step({ arrived: true }), [step]);
  const opened = useCallback(() => step({ open: true }), [step]);

  useEffect(() => {
    if (!leaving) return;
    const timers = [
      setTimeout(() => step({ settled: true }), DOT_TIME * 1000),
      setTimeout(() => step({ overdue: true }), LONGEST_WAIT),
    ];
    return () => timers.forEach(clearTimeout);
  }, [leaving, step]);

  const opening = Boolean(
    journey && !atStart && journey.settled && (journey.drawn || journey.overdue || mapFailed),
  );
  const arrival: Arrival = !journey || journey.arrived ? null : opening ? "opening" : "hidden";

  return (
    <>
      {/* What to show is in the address, which only the browser knows. */}
      <Suspense fallback={!leaving && <BlockLoading />}>
        {!atStart && <MapScreen arrival={arrival} onDrawn={drawn} onArrive={arrive} />}
      </Suspense>
      {(atStart || (journey && !journey.open)) && (
        <Start
          key={visit.count}
          city={city}
          onCity={(next) => {
            setAim(null);
            setCity(next);
          }}
          onSettled={wantMap}
          onAim={setAim}
          leaving={leaving}
          opensAt={opening ? journey?.opensAt : undefined}
          onOpened={opened}
          onLeave={(from, place, elsewhere = city) => {
            if (leaving) return;
            wantMap();
            setJourney({
              dotFrom: place && from,
              opensAt: place ? middleOf(padding) : from,
              settled: false,
              drawn: false,
              overdue: false,
              open: false,
              arrived: false,
            });
            router.push(place ? viewHref({ city: elsewhere, place }) : browseHref(city));
          }}
        />
      )}
      {journey?.dotFrom && !journey.arrived && !mapFailed && (
        <TravelingDot from={journey.dotFrom} to={journey.opensAt} />
      )}
      {journey?.settled && !opening && (
        <Waiting at={journey.opensAt} className={journey.dotFrom ? "bg-pink" : "bg-white"} />
      )}
    </>
  );
}

export type ScreenProps = {
  arrival: Arrival;
  /** Called once the map behind the start screen has something to show. */
  onDrawn: () => void;
  /** Called once the map has come to rest. */
  onArrive: () => void;
};

/** An address and what is around it, or a whole city to look around in. */
function MapScreen(props: ScreenProps) {
  const params = useSearchParams();
  const city = useMemo(() => readBrowsedCity(new URLSearchParams(params)), [params]);
  return city ? <Browse city={city} drawn={readDrawnArea(new URLSearchParams(params))} {...props} /> : <Block {...props} />;
}
