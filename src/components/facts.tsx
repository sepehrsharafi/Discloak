import type { ReactNode } from "react";

/** Names on the left, values on the right. Leaves out what is not known. */
export function Facts({ items }: { items: [name: string, value: ReactNode][] }) {
  return (
    <dl className="space-y-1.5">
      {items.map(
        ([name, value]) =>
          value && (
            <div key={name} className="grid grid-cols-[7rem_1fr] gap-x-3">
              <dt className="text-quiet">{name}</dt>
              <dd>{value}</dd>
            </div>
          ),
      )}
    </dl>
  );
}
