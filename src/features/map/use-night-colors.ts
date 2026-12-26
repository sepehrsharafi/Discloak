"use client";

import { useEffect, useState } from "react";

/**
 * Turns the whole page dark, for as long as this screen is the one showing.
 * Says when the fade has begun: the page stands still for a moment before that,
 * and nothing else should be moving by then.
 */
export function useNightColors(night: boolean) {
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    if (!night) return;
    let current = true;
    const turn = (dark: boolean) => fadeTo(() => document.documentElement.toggleAttribute("data-night", dark));
    turn(true).then(() => current && setIsDark(true));
    return () => {
      current = false;
      setIsDark(false);
      void turn(false);
    };
  }, [night]);
  return isDark;
}

/** The browser fades from a picture of the panels to the new ones, instead of coloring every element anew in each frame. */
async function fadeTo(change: () => void) {
  if (!document.startViewTransition) return change();
  // Without a fade, such as in a hidden tab, the change itself still happens.
  await document.startViewTransition(change).ready.catch(() => {});
}
