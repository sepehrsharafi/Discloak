"use client";

import { motion } from "motion/react";
import { RadioGroup } from "radix-ui";
import { memo } from "react";
import { type Distance, distances } from "@/features/explore/view-state";
import { snap } from "@/lib/motion";

type Props = { value: Distance; onChange: (distance: Distance) => void };

export const DistanceControl = memo(function DistanceControl({ value, onChange }: Props) {
  return (
    <RadioGroup.Root
      aria-label="Distance"
      value={String(value)}
      onValueChange={(next) => onChange(Number(next) as Distance)}
      className="grid grid-cols-3 rounded-full bg-wash p-1"
    >
      {distances.map((distance) => (
        <RadioGroup.Item
          key={distance}
          value={String(distance)}
          className="relative h-9 rounded-full font-semibold text-quiet transition-colors data-[state=checked]:text-ink"
        >
          {distance === value && (
            <motion.span
              layoutId="distance"
              transition={snap}
              className="absolute inset-0 rounded-full bg-surface shadow-sm shadow-midnight/15"
            />
          )}
          <span className="relative">{distance} m</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
});
