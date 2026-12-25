"use client";

import { motion } from "motion/react";
import { glide } from "@/lib/motion";

const DIGITS = Array.from({ length: 10 }, (_, digit) => digit);

/** A number whose digits roll to their new value, like a counter. Years are `plain`. */
export function RollingNumber({ value, plain = false }: { value: number; plain?: boolean }) {
  const text = plain ? String(value) : value.toLocaleString("en-US");
  const characters = text.split("");
  return (
    <span className="inline-flex">
      <span className="sr-only">{text}</span>
      {characters.map((character, index) => {
        // Counting places from the right keeps the ones on the ones.
        const place = characters.length - index;
        if (character === ",") return <span key={`comma-${place}`} aria-hidden>,</span>;
        return (
          <span key={place} aria-hidden className="relative inline-block h-lh overflow-hidden">
            {/* Takes the width of the digit on show, so a 1 stays narrow. */}
            <span className="invisible">{character}</span>
            <motion.span
              className="absolute inset-x-0 top-0 flex flex-col items-center"
              initial={false}
              animate={{ y: `${Number(character) * -10}%` }}
              transition={glide}
            >
              {DIGITS.map((digit) => (
                <span key={digit} className="h-lh">
                  {digit}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}
