"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { readView, type ViewState, viewHref } from "@/lib/view-state";

/** Marks a step in the history that was opened from the one right before it. */
const isOnTop = () => Boolean(window.history.state?.onTop);
/** A new one each time, because Next.js adds its own notes to it. */
const mark = (onTop: boolean) => (onTop ? { onTop } : null);

const isOpen = ({ project, owner }: ViewState) => Boolean(project || owner);
/** How many times back it is to the overview of the address: out of a project, then out of a drawn area. */
const depthOf = (view: ViewState) => Number(isOpen(view)) + Number(Boolean(view.area));

/** The current view, and ways to change it. The URL is the only copy. */
export function useView() {
  const params = useSearchParams();
  const view = useMemo(() => readView(new URLSearchParams(params)), [params]);
  const closing = useRef(false);
  /** So that the two below never change, and what they are handed to does not have to be drawn again with every step. */
  const latest = useRef(view);
  useLayoutEffect(() => {
    latest.current = view;
  }, [view]);

  const update = useCallback(
    (changes: Partial<ViewState>) => {
      const view = latest.current;
      if (!view) return;
      const next = { ...view, ...changes };
      const href = viewHref(next);
      // Going somewhere else earns a step in the history, and so does opening something, so the browser's
      // back button closes it. Small changes do not, nor does a spot without a name yet.
      if (changes.place && view.place.label) window.history.pushState(null, "", href);
      else if (depthOf(next) > depthOf(view)) window.history.pushState(mark(true), "", href);
      else window.history.replaceState(mark(isOnTop()), "", href);
    },
    [],
  );

  /** Closes what was opened last, the same way the browser's back button does. */
  const close = useCallback(() => {
    const view = latest.current;
    if (!view || closing.current) return;
    const without: Partial<ViewState> = isOpen(view)
      ? { project: undefined, owner: undefined, lights: undefined }
      : { area: undefined, kind: undefined };
    if (!isOnTop()) return update(without);
    closing.current = true;
    window.addEventListener(
      "popstate",
      () => {
        closing.current = false;
        // Whatever else changed in the meantime stays, like the satellite view.
        window.history.replaceState(mark(isOnTop()), "", viewHref({ ...view, ...without }));
      },
      { once: true },
    );
    window.history.back();
  }, [update]);

  return { view, update, close };
}
