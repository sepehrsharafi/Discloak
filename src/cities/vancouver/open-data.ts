import { opendatasoft } from "../shared/opendatasoft";

export { quoted } from "../shared/opendatasoft";

export const { recordsUrl, fetchRecords, fetchExport } = opendatasoft("opendata.vancouver.ca");

export const datasets = {
  permits: "issued-building-permits",
  addresses: "property-addresses",
} as const;
