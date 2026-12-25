"use client";

import type { City, Lobbying, Owner } from "@/cities/types";
import { useRemote } from "@/lib/use-remote";

type Query = { cityId: string; supports: City["supports"]; address: string; lotId?: string };

/** Who owns a site, and who they paid to influence the city. The one place that decides what may be looked up. */
export function useBackground({ cityId, supports, address, lotId }: Query) {
  const base = `/api/${cityId}`;
  const owner = useRemote<Owner | null>(lotId && supports.owners ? `${base}/owner?lot=${lotId}` : null);
  // Private owners get no further lookups at all.
  const known = owner.status === "ready" && owner.data !== null && owner.data.kind !== "private";
  // An unknown owner does not hide lobbying that names the address.
  const ownerless = !supports.owners || !lotId || (owner.status === "ready" && owner.data === null);
  const mayLookUpLobbying = supports.lobbying && (known || ownerless);
  const lobbying = useRemote<Lobbying[]>(
    mayLookUpLobbying ? `${base}/lobbying?${new URLSearchParams({ address, ...(lotId && { lot: lotId }) })}` : null,
  );
  return { owner, known, lobbying: mayLookUpLobbying ? lobbying : null };
}
