"use client";

import { clsx } from "clsx";
import { motion } from "motion/react";
import { useState } from "react";
import type { LatLon } from "@/cities/types";
import { unfold } from "@/lib/motion";
import { PhotoFigure } from "./photo-figure";
import { usePhoto } from "./use-photo";

type Props = LatLon & { city: string; address: string; className?: string };

/**
 * Looks for a photo of this exact building and unfolds it once it has loaded.
 * Most buildings have none. Then nothing shows, not even an empty frame.
 */
export function LivePhoto({ city, address, lat, lon, className }: Props) {
  const photo = usePhoto({ city, address, lat, lon });
  const [loaded, setLoaded] = useState(false);

  if (!photo) return null;
  return (
    <motion.div
      initial={false}
      animate={loaded ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 }}
      transition={unfold}
      className="overflow-hidden"
    >
      <div className={clsx(className)}>
        <PhotoFigure photo={photo} address={address} onLoad={() => setLoaded(true)} />
      </div>
    </motion.div>
  );
}
