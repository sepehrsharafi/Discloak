"use client";

import { type PointerEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import type { LatLon } from "@/cities/types";
import { button } from "@/components/button";
import { cornersOf, type ScreenPoint } from "@/lib/area";
import { useMap } from "./map-context";

/** In pixels. Anything smaller was a tap and not a drawing. */
const SMALLEST = 24;

type Props = { onDrawn: (corners: LatLon[]) => void; onCancel: () => void };

/** Lies over the map while someone draws around a part of it with a finger or the mouse. Letting go closes the shape. */
export function DrawArea({ onDrawn, onCancel }: Props) {
  const map = useMap();
  const line = useRef<ScreenPoint[]>([]);
  const [path, setPath] = useState("");
  const [missed, setMissed] = useState(false);
  const cancel = useEffectEvent(onCancel);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && cancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function show(points: ScreenPoint[]) {
    line.current = points;
    setPath(points.map(({ x, y }, index) => `${index ? "L" : "M"}${x} ${y}`).join(""));
  }

  const pointOf = ({ clientX, clientY }: PointerEvent): ScreenPoint => ({ x: clientX, y: clientY });

  function finish() {
    const points = line.current;
    if (!map || points.length === 0) return;
    const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
    const size = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const corners = size < SMALLEST ? null : cornersOf(points);
    if (!corners) {
      show([]);
      setMissed(true);
      return;
    }
    onDrawn(corners.map(({ x, y }) => {
      const { lat, lng } = map.unproject([x, y]);
      return { lat, lon: lng };
    }));
  }

  return (
    <>
      <div
        className="fixed inset-0 z-5 cursor-crosshair touch-none"
        onPointerDown={(event) => {
          // A second finger does not start another line.
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          setMissed(false);
          show([pointOf(event)]);
        }}
        onPointerMove={(event) => {
          if (event.isPrimary && line.current.length > 0) show([...line.current, pointOf(event)]);
        }}
        onPointerUp={(event) => event.isPrimary && finish()}
        onPointerCancel={() => show([])}
      >
        <svg aria-hidden className="size-full">
          <path d={path} strokeLinecap="round" strokeLinejoin="round" className="fill-rise/15 stroke-rise stroke-3" />
        </svg>
      </div>
      <div className="pointer-events-none fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 flex md:right-4 md:bottom-8 md:left-100 lg:left-120">
        <div className="pointer-events-auto glass flex min-h-14 items-center gap-4 rounded-full py-1.5 pr-1.5 pl-5 max-md:w-full max-md:justify-between motion-safe:animate-appear">
          <p role="status" className="font-semibold">
            {missed ? "Not quite a loop. Try a bigger one" : "Draw a loop around an area"}
          </p>
          <button type="button" onClick={onCancel} className={button("primary", "shrink-0")}>
            Cancel
          </button>
        </div>
      </div>
    </>
  );
}
