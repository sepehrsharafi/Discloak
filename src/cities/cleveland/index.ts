import type { City } from "../types";
import { tiled } from "../united-states/photos";

const OHIO = "https://maps.ohio.gov/image/rest/services";

export const cleveland: City = {
  id: "cleveland",
  name: "Cleveland",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 41.4993, lon: -81.6944 },
  bounds: { south: 41.39, west: -81.88, north: 41.61, east: -81.53 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [
    tiled(2023, `${OHIO}/osip_3_cache/MapServer`, 20),
    // Always the latest one. The state flew over Cleveland in March 2025.
    tiled(2025, `${OHIO}/osip_most_current_cache/MapServer`, 20),
  ],
  photoCredit: "Photos: Ohio Statewide Imagery Program (OGRIP)",
  dataCredit: { label: "City of Cleveland Open Data", href: "https://data.clevelandohio.gov" },
  addressCredit: "Addresses: State of Ohio",
  note: "These records cover the City of Cleveland only, not its suburbs.",
  examples: [
    { label: "2017 West 44th Street", district: "Cleveland", lat: 41.478685, lon: -81.716234 },
    { label: "1328 East 85th Street", district: "Cleveland", lat: 41.519497, lon: -81.628812 },
    { label: "2193 East 95th Street", district: "Cleveland", lat: 41.498494, lon: -81.620522 },
    { label: "1913 Abbey Avenue", district: "Cleveland", lat: 41.484276, lon: -81.698361 },
  ],
};
