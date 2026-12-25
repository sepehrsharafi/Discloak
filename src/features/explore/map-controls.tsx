"use client";

import { clsx } from "clsx";
import { AnimatePresence, motion, type MotionValue } from "motion/react";
import { aerialOf } from "@/cities/aerial";
import type { City, LatLon } from "@/cities/types";
import { Icon } from "@/components/icon";
import type { Padding } from "@/features/map/camera";
import { Recenter } from "@/features/map/recenter";
import { SatelliteButton } from "@/features/map/satellite-button";
import { BigYear, TimeDial } from "@/features/time/time-dial";
import type { Bounds } from "@/lib/geo";
import { glide } from "@/lib/motion";
import { useWideScreen } from "@/lib/use-media";

type Props = {
  city: City;
  place: LatLon;
  /** What the map shows until someone moves it, and what that is called. Without one there is nothing to go back to. */
  home?: { bounds: Bounds; label: string };
  padding: Padding;
  satellite: boolean;
  onSatellite: (on: boolean) => void;
  /** Whether the time slider is open. */
  slider: boolean;
  position: MotionValue<number>;
  onOpenSlider: () => void;
  onCloseSlider: () => void;
  onYear: (year: number) => void;
  onDraw?: () => void;
};

/** The buttons that float over the map. Going back in time takes a city that shares its old photos. */
export function MapControls(props: Props) {
  return useWideScreen() ? <Row {...props} /> : <Corner {...props} />;
}

function Row({
  city, place, home, padding, satellite, onSatellite, slider, position, onOpenSlider, onCloseSlider, onYear, onDraw,
}: Props) {
  const years = city.photoYears;
  const newest = aerialOf(city).at(-1);
  return (
    <div className="pointer-events-none fixed right-4 bottom-8 left-100 z-10 flex flex-col items-start gap-3 lg:left-120">
      <AnimatePresence>{slider && <BigYear years={years} position={position} />}</AnimatePresence>
      <div className="flex w-full flex-wrap items-center gap-3 motion-safe:animate-rise">
        {years.length > 1 && (
          <TimeDial
            years={years}
            place={place}
            position={position}
            open={slider}
            onOpen={onOpenSlider}
            onClose={onCloseSlider}
            onSettle={onYear}
          />
        )}
        {newest && !slider && (
          <SatelliteButton photo={newest} place={place} on={satellite} onChange={onSatellite} />
        )}
        {!slider && onDraw && (
          <button
            type="button"
            onClick={onDraw}
            className="glass pointer-events-auto flex h-14 items-center gap-3 rounded-full pr-6 pl-2 font-semibold"
          >
            <span className="grid size-10 place-items-center rounded-full bg-surface">
              <Icon name="draw" />
            </span>
            Draw an area
          </button>
        )}
        {!slider && home && <Recenter home={home.bounds} label={home.label} padding={padding} />}
      </div>
    </div>
  );
}

/** On a phone the map needs the room, so small round buttons stay out of the way in a corner. */
function Corner({
  city, place, home, padding, satellite, onSatellite, slider, position, onOpenSlider, onCloseSlider, onYear, onDraw,
}: Props) {
  const years = city.photoYears;
  return (
    <>
      {!slider && (
        <div className="pointer-events-none fixed top-[calc(4.5rem+env(safe-area-inset-top))] right-3 z-10 flex flex-col items-center gap-2.5 motion-safe:animate-rise">
          {aerialOf(city).length > 0 && (
            <button
              type="button"
              aria-label="Satellite"
              aria-pressed={satellite}
              onClick={() => onSatellite(!satellite)}
              className={clsx(round, satellite ? "bg-ink text-surface shadow-lg shadow-midnight/25" : "glass")}
            >
              <Icon name="layers" />
            </button>
          )}
          {years.length > 1 && (
            <button type="button" aria-label="Then and now" onClick={onOpenSlider} className={clsx(round, "glass")}>
              <Icon name="history" />
            </button>
          )}
          {onDraw && (
            <button type="button" aria-label="Draw an area" onClick={onDraw} className={clsx(round, "glass")}>
              <Icon name="draw" />
            </button>
          )}
          {home && <Recenter home={home.bounds} label={home.label} padding={padding} />}
        </div>
      )}
      <AnimatePresence>
        {slider && (
          <motion.div
            initial={{ y: "120%" }}
            animate={{ y: 0 }}
            exit={{ y: "120%" }}
            transition={glide}
            className="pointer-events-none fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 space-y-2"
          >
            <BigYear years={years} position={position} />
            <TimeDial
              years={years} place={place} position={position} open
              onOpen={onOpenSlider} onClose={onCloseSlider} onSettle={onYear}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const round = "pointer-events-auto grid size-11 place-items-center rounded-full transition-colors";
