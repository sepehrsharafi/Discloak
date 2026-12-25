"use client";

import type { DragControls } from "motion/react";
import { type RefObject, useEffect } from "react";

/** The strip at the top of a sheet. It reaches a little over the edge, so a thumb that lands just above it still gets hold. */
export const gripStrip =
  "relative flex h-9 shrink-0 cursor-grab touch-none items-center justify-center before:absolute before:inset-x-0 before:-top-3 before:bottom-0";

export const GripBar = () => <span className="h-1.5 w-12 rounded-full bg-quiet/45" />;

type Options = {
  controls: DragControls;
  scroller: RefObject<HTMLElement | null>;
  /** Whether the sheet can still go up. If so, that comes before scrolling. */
  canRise: boolean;
  disabled?: boolean;
};

/**
 * Lets a finger move the sheet from anywhere in its content, not only by the
 * grip. Pulling down moves it once the content is at its top, and everything
 * else is left to the browser to scroll.
 */
export function useSheetGrip({ controls, scroller, canRise, disabled = false }: Options) {
  useEffect(() => {
    const element = scroller.current;
    if (!element || disabled) return;
    let from: Touch | null = null;
    let pointer: PointerEvent | null = null;
    let movesSheet = false;

    function onPointer(event: PointerEvent) {
      pointer = event;
    }
    function onTouchStart(event: TouchEvent) {
      from = event.touches.length === 1 ? event.touches[0] : null;
      movesSheet = false;
    }
    function onTouchMove(event: TouchEvent) {
      if (from && pointer) {
        const right = event.touches[0].clientX - from.clientX;
        const down = event.touches[0].clientY - from.clientY;
        if (right === 0 && down === 0) return;
        // The first move decides, for as long as the finger stays down.
        from = null;
        movesSheet = Math.abs(down) > Math.abs(right) && (down > 0 ? element!.scrollTop <= 0 : canRise);
        if (movesSheet) controls.start(pointer);
      }
      // Otherwise the browser starts to scroll and takes the finger away from the sheet.
      if (movesSheet && event.cancelable) event.preventDefault();
    }

    const stop = new AbortController();
    const { signal } = stop;
    element.addEventListener("pointerdown", onPointer, { signal });
    element.addEventListener("pointermove", onPointer, { signal });
    element.addEventListener("touchstart", onTouchStart, { signal, passive: true });
    element.addEventListener("touchmove", onTouchMove, { signal, passive: false });
    return () => stop.abort();
  }, [controls, scroller, canRise, disabled]);
}
