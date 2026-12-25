"use client";

import type { City, Owner, Place } from "@/cities/types";
import { Icon } from "@/components/icon";
import { YouDot } from "@/components/you-dot";
import { type Remote, useRemote } from "@/lib/use-remote";

type Props = { city: City; place: Place; onOpen: () => void };

/** The searched address in the overview. Says who owns it, where the city publishes that, and opens like any project in the list. */
export function AddressRow({ city, place, onOpen }: Props) {
  const { owners } = city.supports;
  const owner = useRemote<Owner | null>(owners && place.lotId ? `/api/${city.id}/owner?lot=${place.lotId}` : null);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="grid w-full grid-cols-[2.5rem_1fr_auto] items-center gap-x-3 rounded-2xl bg-wash px-4 py-3 text-left transition-colors duration-200 hover:bg-line/70"
    >
      <YouDot className="mx-auto" />
      <span className="min-w-0">
        <span className="block font-semibold">{owners ? "Who's behind this address?" : "Any lobbying for this address?"}</span>
        <span className="block truncate text-small text-quiet">
          {owners ? shortAnswer(owner) : "Check the city's lobbying records"}
        </span>
      </span>
      <Icon name="down" className="size-4 -rotate-90 text-quiet" />
    </button>
  );
}

function shortAnswer(owner: Remote<Owner | null>) {
  if (owner.status === "loading") return "Looking it up…";
  if (owner.status === "failed") return "The owner records are not answering";
  // Without a lot there is nothing to ask for.
  if (owner.status !== "ready" || !owner.data) return "No owner on record";
  return owner.data.kind === "private" ? "Privately owned" : owner.data.name;
}
