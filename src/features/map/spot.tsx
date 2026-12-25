"use client";

import type { CenterZoomBearing, Map, Subscription } from "maplibre-gl";
import { animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { LatLon, Place } from "@/cities/types";
import { YouDot } from "@/components/you-dot";
import { distanceBetween, isNextDoor } from "@/lib/geo";
import { easeGlide } from "@/lib/motion";
import type { Arrival } from "@/features/explore/journey";
import { OPENING_TIME } from "@/features/start/cloak";
import { aroundCircle, cameraFor, closeIn, middleOf, type Padding, prepare, settle } from "./camera";
import { circleOn } from "./circle-layer";
import { useMap } from "./map-context";
import type { Look } from "./outline";
import { Pin } from "./pin";

const MOST_ATTEMPTS = 3;

/** Around the corner takes a moment, another continent a little longer. */
function flightTime(meters: number) {
  if (meters < 2_000) return 900;
  return meters < 200_000 ? 2_000 : 3_000;
}

/**
 * Flies somewhere and reports the landing. Resizing the window can cut a flight
 * short, so it only counts once the map is really there.
 */
function fly(map: Map, { lat, lon }: LatLon, camera: CenterZoomBearing, onLand: () => void): Subscription {
  const container = map.getContainer();
  let attempts = 0;

  function start() {
    attempts += 1;
    map.flyTo({
      ...camera,
      duration: flightTime(distanceBetween({ lat: map.getCenter().lat, lon: map.getCenter().lng }, { lat, lon })),
      curve: 1.3,
      easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
    });
  }

  function finish() {
    landing.unsubscribe();
    container.style.pointerEvents = "";
  }

  // An earlier flight has to end first, or its landing would be taken for this one.
  map.stop();
  container.style.pointerEvents = "none";
  const landing = map.on("moveend", () => {
    const there = Math.abs(map.getZoom() - (camera.zoom ?? 0)) < 0.01 && map.getBounds().contains([lon, lat]);
    if (!there && attempts < MOST_ATTEMPTS) return start();
    finish();
    onLand();
  });
  start();
  return { unsubscribe: finish };
}

/**
 * Moves the map within the neighborhood, and calls `draw` for the same share of
 * the way in the same frame. With a clock of its own, whatever that draws would
 * swell and shrink against the map.
 */
function moveTogether(map: Map, { lat, lon }: LatLon, camera: CenterZoomBearing, padding: Padding, still: boolean, draw: (share: number) => void) {
  const [now, goal] = [map.project([lon, lat]), middleOf(padding)];
  const inPlace = Math.hypot(now.x - goal.x, now.y - goal.y) < 2;
  let latest = 0;
  let movedAt = performance.now();
  let stopped = false;
  const drawAt = (time: number) => {
    if (stopped) return;
    latest = Math.max(latest, time);
    draw(settle.easing(latest));
  };
  map.easeTo({
    // Zooming around the dot keeps it perfectly still. Moving the middle of the map would let it sway.
    ...(inPlace ? { zoom: camera.zoom, around: [lon, lat] } : camera),
    duration: still ? 0 : settle.duration,
    easing(time) {
      movedAt = performance.now();
      drawAt(time);
      return settle.easing(time);
    },
  });
  // Someone who grabs the map stops it halfway. What is drawn still has to get there.
  const rest = animate(0, 1, {
    duration: still ? 0 : settle.duration / 1000,
    ease: "linear",
    onUpdate: (time) => (time === 1 || performance.now() - movedAt > 100) && drawAt(time),
  });
  return {
    stop() {
      stopped = true;
      rest.stop();
    },
  };
}

type Props = {
  place: Place;
  distance: number;
  padding: Padding;
  /** Whether the map has landed here. */
  landed: boolean;
  /** Set while someone comes here from the start screen, which still covers the map. Another dot leads the way then. */
  arrival: Arrival;
  /** Whether the address of this spot is still being looked up. */
  searching: boolean;
  look: Look;
  /** Called once there is something to see here, behind the start screen. */
  onDrawn: () => void;
  /** Called once the map has landed and the circle starts to open. */
  onArrive: () => void;
};

/** Flies to the searched spot, then uncovers a circle around it. To a spot next door it just slides over. */
export function Spot({ place, distance, padding, landed, arrival, searching, look, onDrawn, onArrive }: Props) {
  const map = useMap();
  const still = useReducedMotion() ?? false;
  const radius = useRef(0);
  const { lat, lon, label } = place;
  /** Where the dot and the circle are. They trail behind the place while they slide over. */
  const [center, setCenter] = useState<LatLon>({ lat, lon });
  // Coming back from another page restores this screen, landed, but on a new map.
  const landing = useRef<{ map: Map | null; at: LatLon } | null>(landed ? { map: null, at: { lat, lon } } : null);

  useEffect(() => {
    if (!map) return;
    const circle = circleOn(map);
    let opening: { stop: () => void } | undefined;
    let flight: Subscription | undefined;

    const camera = cameraFor(map, aroundCircle({ lat, lon }, distance), padding);
    if (!camera) return;
    const before = landing.current && isNextDoor(landing.current.at, { lat, lon }) ? landing.current : null;

    const show = (at: LatLon, reach: number) => {
      radius.current = reach;
      landing.current = { map, at };
      circle.draw(at, reach);
    };
    const uncover = () => {
      show({ lat, lon }, 0);
      setCenter({ lat, lon });
      onArrive();
      opening = animate(0, distance, {
        duration: still ? 0 : 0.6,
        ease: easeGlide,
        onUpdate: (reach) => show({ lat, lon }, reach),
      });
    };
    const slideOver = (from: LatLon) => {
      const fromRadius = Math.max(radius.current, 1);
      const moves = from.lat !== lat || from.lon !== lon;
      onArrive();
      opening = moveTogether(map, { lat, lon }, camera, padding, still, (share) => {
        const at = { lat: from.lat + (lat - from.lat) * share, lon: from.lon + (lon - from.lon) * share };
        // Zooming multiplies, so the radius does too. On the screen the circle then keeps its size.
        show(at, fromRadius * (distance / fromRadius) ** share);
        if (moves) setCenter(at);
      });
    };

    if (arrival === "hidden") {
      circle.draw(null);
      flight = prepare(map, camera, { lat, lon }, onDrawn);
    } else if (arrival === "opening") {
      flight = closeIn(map, camera, { lat, lon }, still ? 0 : OPENING_TIME, uncover);
    } else if (before?.map === map) {
      slideOver(before.at);
    } else if (before) {
      map.jumpTo(camera);
      show({ lat, lon }, distance);
      onArrive();
    } else {
      circle.draw(null);
      flight = fly(map, { lat, lon }, camera, uncover);
    }

    return () => {
      flight?.unsubscribe();
      opening?.stop();
    };
  }, [map, lat, lon, distance, padding, still, arrival, onDrawn, onArrive]);

  // Nothing of it stays behind on a map without an address.
  useEffect(() => {
    if (!map) return;
    return () => {
      // The map itself may be gone by now, together with this screen.
      if (map.style) circleOn(map).draw(null);
    };
  }, [map]);

  useEffect(() => {
    if (map) circleOn(map).fadeTo(look);
  }, [map, look]);

  if (arrival) return null;
  // On the way there it already marks the goal.
  const dot = landed ? center : { lat, lon };
  return (
    <Pin lat={dot.lat} lon={dot.lon} className="pointer-events-none z-4">
      {(landed || searching) && (
        <motion.span
          key={searching ? "searching" : "landed"}
          aria-hidden
          className="absolute inset-0 rounded-full bg-pink"
          initial={{ scale: 1, opacity: 0.6 }}
          animate={{ scale: 5, opacity: 0 }}
          transition={{ duration: 1.1, ease: "easeOut", repeat: searching ? Infinity : 0 }}
        />
      )}
      <YouDot className="relative size-5 ring-4 ring-white" />
      <span className="sr-only">{label || "Finding the address"}</span>
    </Pin>
  );
}
