import Link from "next/link";
import type { ProjectPage } from "@/cities/project-store";
import { homesText, stageLabel } from "@/lib/describe";
import { sizeOf } from "@/lib/size";

type Props = { items: { page: ProjectPage; distance?: number }[] };

export function ProjectLinks({ items }: Props) {
  return (
    <ul className="-mx-3 grid gap-x-6 lg:grid-cols-2">
      {items.map(({ page, distance }) => {
        const { address, homes, floors, city } = page.main;
        const size = sizeOf(page.main);
        return (
          <li key={page.slug}>
            <Link
              href={`/${city}/${page.slug}`}
              className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-wash"
            >
              <span className="text-center">
                <span className="block font-display text-title">{size?.value}</span>
                <span className="block text-small text-quiet">{size?.unit}</span>
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{address}</span>
                {floors && homes ? <span className="block text-small text-quiet">{homesText(homes)}</span> : null}
                <span className="block text-small text-quiet">{stageLabel(page.main)}</span>
              </span>
              {distance !== undefined && <span className="text-small text-quiet">{distance} m</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
