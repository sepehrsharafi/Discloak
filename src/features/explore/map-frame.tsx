"use client";

import type { ComponentProps, ReactNode } from "react";
import type { City } from "@/cities/types";
import { useMapFailed } from "@/features/map/map-context";
import { MapCredit } from "@/features/map/map-credit";
import { MapFailed } from "@/features/map/map-failed";
import { AddressSearch } from "@/features/search/address-search";
import { CityPicker } from "@/features/search/city-picker";
import { useWideScreen } from "@/lib/use-media";
import { Logo } from "./logo";
import { Panel, TopBar } from "./panel";

type Props = Omit<ComponentProps<typeof Panel>, "header"> & {
  city: City;
  onCity: (city: City) => void;
  search: Pick<ComponentProps<typeof AddressSearch>, "mark" | "initialText" | "placeholder" | "onChoose">;
  /** Whose photos lie on the map, if any. */
  photoCredit?: string;
  /** Set while the whole map is needed. */
  hidesSearch?: boolean;
  /** Whatever a phone shows in place of the panel. */
  sheet?: ReactNode;
};

/** What stands around the map wherever someone is on it: the search with its city, the panel, and the credits. */
export function MapFrame({ city, onCity, search, photoCredit, hidesSearch = false, sheet, ...panel }: Props) {
  const wide = useWideScreen();
  const cityPicker = <CityPicker value={city} onChange={onCity} className={wide ? undefined : "h-12 pr-4 text-small whitespace-nowrap text-quiet"} />;
  const field = <AddressSearch city={city} floating={!wide} aside={wide ? undefined : cityPicker} {...search} />;
  return (
    <>
      {useMapFailed() ? <MapFailed /> : <MapCredit photos={photoCredit} />}
      {!wide && !hidesSearch && <TopBar arrival={panel.arrival}>{field}</TopBar>}
      {sheet}
      <Panel
        {...panel}
        header={
          <>
            <div className="mb-3 flex items-center justify-between">
              <Logo />
              {cityPicker}
            </div>
            {field}
          </>
        }
      />
    </>
  );
}
