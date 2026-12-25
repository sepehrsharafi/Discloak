"use client";

import type { City } from "@/cities/types";
import { LobbyingAnswer } from "@/features/who/lobbying-section";
import { OwnerName } from "@/features/who/owner-name";
import { useBackground } from "@/features/who/use-background";
import { PageSection } from "./page-shell";

type Props = { cityId: string; supports: City["supports"]; address: string; lotId?: string };

/** Who owns the site, and who it paid to influence the city. Loads in the browser, because the city can take seconds. */
export function Background({ cityId, supports, address, lotId }: Props) {
  const { owner, lobbying } = useBackground({ cityId, supports, address, lotId });
  return (
    <>
      {supports.owners && (
        <PageSection title="Who's behind it">
          <OwnerName owner={owner} hasLot={Boolean(lotId)} />
          <noscript>Looking up the owner needs JavaScript.</noscript>
        </PageSection>
      )}
      {lobbying && (
        <PageSection title="Lobbying">
          <div className="max-w-xl">
            <LobbyingAnswer lobbying={lobbying} />
          </div>
        </PageSection>
      )}
    </>
  );
}
