"use client";

import { AnimatePresence, motion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import { glide } from "@/lib/motion";

/** A short text that rolls over to its new value. What stands next to it glides along instead of jumping. */
export function ChangingText({ children: text }: { children: string }) {
  const sizer = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number>();

  // Also when the font arrives, and not only when the text changes.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => setWidth(sizer.current!.getBoundingClientRect().width));
    observer.observe(sizer.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.span
      className="relative inline-flex h-lh overflow-hidden whitespace-nowrap"
      initial={false}
      animate={{ width: width ?? "auto" }}
      transition={glide}
    >
      {/* Takes the room the new text needs, and is as wide as that. */}
      <span ref={sizer} aria-hidden className="invisible shrink-0">
        {text}
      </span>
      <AnimatePresence initial={false}>
        <motion.span
          key={text}
          className="absolute inset-y-0 left-0"
          initial={{ y: "70%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-70%", opacity: 0 }}
          transition={glide}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}
