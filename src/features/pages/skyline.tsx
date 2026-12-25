import { clsx } from "clsx";
import Link from "next/link";
import type { SizeUnit } from "@/lib/size";
import { plural } from "@/lib/text";

export type Tower = {
  key: string;
  /** Floors or homes, the same for all towers. */
  size: number;
  label: string;
  /** Anything more to say about it, such as how far away it is. */
  detail?: string;
  href?: string;
};

type Props = {
  towers: Tower[];
  unit: SizeUnit;
  /** Whether the first tower is what the page is about. */
  subject?: boolean;
};

const singular: Record<SizeUnit, string> = { floors: "floor", homes: "home" };

/** One line per floor. Where only the homes are known, windows that promise no height. */
function faceOf({ size }: Tower, unit: SizeUnit) {
  if (unit === "floors") {
    const floor = `calc(100% / ${size})`;
    return `repeating-linear-gradient(to top, transparent 0 calc(${floor} - 1px), var(--color-cobalt) calc(${floor} - 1px) ${floor})`;
  }
  const grid = "transparent 0 8px, var(--color-cobalt) 8px 11px";
  return `repeating-linear-gradient(to top, ${grid}), repeating-linear-gradient(to right, ${grid})`;
}

/**
 * Towers drawn floor by floor, white like the page they stand on, so the page
 * itself seems to rise into the blue.
 */
export function Skyline({ towers, unit, subject = true }: Props) {
  const biggest = Math.max(10, ...towers.map((tower) => tower.size));
  return (
    <ul className="flex h-full items-end gap-2 md:gap-3">
      {towers.map((tower, index) => {
        const main = subject && index === 0;
        const size = plural(tower.size, singular[unit]);
        const body = (
          <>
            <span aria-hidden className="mb-2 block text-center text-white">
              <span className={clsx("block font-display", main ? "text-display" : "text-lead")}>
                {tower.size.toLocaleString("en-US")}
              </span>
              {main && <span className="block">{size.split(" ")[1]}</span>}
            </span>
            <span
              aria-hidden
              style={{
                height: `${(tower.size / biggest) * 78}%`,
                animationDelay: `${index * 90}ms`,
                backgroundImage: faceOf(tower, unit),
              }}
              className={clsx(
                "block min-h-2 bg-white motion-safe:animate-build",
                !main && "opacity-70 transition-opacity duration-300 group-hover:opacity-100",
              )}
            />
            <span className="sr-only">{[tower.label, size, tower.detail].filter(Boolean).join(", ")}</span>
          </>
        );
        const column = "group flex h-full flex-col justify-end";
        return (
          <li
            key={tower.key}
            title={`${tower.label}, ${size}`}
            // A phone has room for six.
            className={clsx("h-full min-w-0 max-md:nth-[n+7]:hidden", main ? "flex-[2.4]" : "flex-1")}
          >
            {tower.href ? (
              <Link href={tower.href} className={column}>
                {body}
              </Link>
            ) : (
              <div className={column}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
