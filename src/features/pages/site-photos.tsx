"use client";

import { motion, type MotionValue, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { useState } from "react";
import type { LatLon, PhotoYear } from "@/cities/types";
import { BigYear, YearTrack } from "@/features/time/time-dial";
import { toMercator } from "@/lib/mercator";
import { tileAddress } from "@/lib/tiles";

const ZOOM = 18;
const TILE = 256;
/** Enough tiles to fill the circle wherever the spot falls inside its own tile. */
const REACH = [-2, -1, 0, 1, 2];

type Props = LatLon & { address: string; years: PhotoYear[]; credit?: string };

/** The site from the air, seen through a round window, with the years on a slider. */
export function SitePhotos({ lat, lon, address, years, credit }: Props) {
  const position = useMotionValue(years.length - 1);
  const [at, setAt] = useState(years.length - 1);
  useMotionValueEvent(position, "change", (value) => setAt(Math.round(value)));

  return (
    <figure>
      <div className="relative">
        <div className="relative mx-auto aspect-square w-full max-w-160 overflow-hidden rounded-full bg-wash">
          {years.map(
            (photo, index) =>
              Math.abs(index - at) <= 1 && (
                <Photo key={photo.year} photo={photo} index={index} position={position} lat={lat} lon={lon} />
              ),
          )}
          <span aria-hidden className="absolute top-1/2 left-1/2 size-5 -translate-1/2 rounded-full bg-pink ring-4 ring-white" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-[12%] flex justify-center">
          <BigYear years={years} position={position} />
        </div>
      </div>
      {years.length > 1 && (
        <div className="mt-6 px-4">
          <YearTrack years={years} position={position} />
        </div>
      )}
      <figcaption className="mt-3 text-small text-quiet">
        {address} from the air{years.length > 1 && `, ${years[0].label} to ${years.at(-1)!.label}`}. {credit}
      </figcaption>
    </figure>
  );
}

type PhotoProps = LatLon & { photo: PhotoYear; index: number; position: MotionValue<number> };

function Photo({ photo, index, position, lat, lon }: PhotoProps) {
  const opacity = useTransform(position, (at) => Math.min(1, Math.max(0, at - index + 1)));
  const point = toMercator({ lat, lon });
  // Coarser photos are blown up, so every year shows the same piece of ground.
  const zoom = Math.min(ZOOM, photo.maxZoom);
  const size = TILE * 2 ** (ZOOM - zoom);
  const [x, y] = [point.x * 2 ** zoom, point.y * 2 ** zoom];
  const [column, row] = [Math.floor(x), Math.floor(y)];
  return (
    <motion.div style={{ opacity }} className="absolute top-1/2 left-1/2">
      {REACH.flatMap((dy) =>
        REACH.map((dx) => (
          // Plain map tiles from the city, already the right size.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${dx} ${dy}`}
            alt=""
            loading="lazy"
            draggable={false}
            width={size}
            height={size}
            src={tileAddress(photo.tileUrl, zoom, column + dx, row + dy)}
            className="absolute max-w-none"
            style={{ left: (column + dx - x) * size, top: (row + dy - y) * size }}
          />
        )),
      )}
    </motion.div>
  );
}
