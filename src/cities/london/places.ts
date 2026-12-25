import type { LatLon } from "../types";
import { siteAddress, type SiteFields } from "../united-kingdom/addresses";
import { placeFinder, plain, type Labeled } from "../united-kingdom/places";
import { bounds, districtOf, insideLondon, pointOf, type Centroid } from "./borders";
import { findApplications } from "./datahub";

type Site = SiteFields & { centroid?: Centroid | null };

const COLUMNS = ["site_name", "site_number", "street_name", "centroid"];

const located = (sites: Site[]) =>
  sites.flatMap((site): Labeled[] => {
    const point = pointOf(site.centroid);
    const label = siteAddress(site);
    // Without a number it is a building or a piece of land, not an address.
    return point && /^\d/.test(label) ? [{ label, ...point }] : [];
  });

async function search(number: string, street: string) {
  const sites = await findApplications<Site>({
    query: {
      bool: {
        should: [
          { bool: { must: [{ match_phrase: { site_number: number } }, { match_phrase_prefix: { street_name: street } }] } },
          { match_phrase_prefix: { site_name: `${number} ${street}` } },
        ],
        minimum_should_match: 1,
        filter: [insideLondon],
      },
    },
    _source: COLUMNS,
    size: 30,
  });
  return located(sites).filter(({ label }) => plain(label).startsWith(`${plain(number)} `));
}

async function around({ lat, lon }: LatLon, radius: number) {
  const sites = await findApplications<Site>({
    query: { bool: { filter: [{ geo_distance: { distance: `${radius}m`, centroid: { lat, lon } } }] } },
    _source: COLUMNS,
    sort: [{ _geo_distance: { centroid: { lat, lon }, unit: "m" } }],
    size: 20,
  });
  return located(sites);
}

/** Over a million applications hold many addresses that OpenStreetMap lacks. */
export const { fetchPlaces, fetchPlaceAt } = placeFinder({ bounds, districtOf, records: { search, around } });
