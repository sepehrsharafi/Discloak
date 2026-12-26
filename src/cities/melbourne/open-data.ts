import { opendatasoft } from "../shared/opendatasoft";

export { quoted } from "../shared/opendatasoft";

const HOST = "data.melbourne.vic.gov.au";

export const { fetchRecords, fetchExport } = opendatasoft(HOST);

export const datasets = {
  developments: "development-activity-monitor",
  permits: "building-permits",
  /** Every building the city counts, once a year. */
  buildings: "buildings-with-name-age-size-accessibility-and-bicycle-facilities",
  /** Outlines with an address and a number, new every week. */
  properties: "property-boundaries",
  /** Every single house number, but from 2021. */
  addresses: "street-addresses",
} as const;

/** The portal's own page of a dataset, narrowed down to a search. */
export const recordPageUrl = (dataset: string, search: string) =>
  `https://${HOST}/explore/dataset/${dataset}/table/?${new URLSearchParams({ q: search })}`;
