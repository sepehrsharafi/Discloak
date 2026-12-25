import type { City } from "../types";
import { drawn, tiled } from "../united-states/photos";

const PENNSYLVANIA = "https://imagery.pasda.psu.edu/arcgis/rest/services";

export const pittsburgh: City = {
  id: "pittsburgh",
  name: "Pittsburgh",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 40.4406, lon: -79.9959 },
  bounds: { south: 40.36, west: -80.1, north: 40.502, east: -79.865 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [
    drawn(2010, `${PENNSYLVANIA}/pasda/NAIP2010WEB/MapServer`, 17),
    drawn(2015, `${PENNSYLVANIA}/pasda/NAIP2015WEB/MapServer`, 17),
    tiled(2018, `${PENNSYLVANIA}/PEMAImagery2018_2020cache/MapServer`, 19, "2018–20"),
    tiled(2021, `${PENNSYLVANIA}/PEMAImagery_2021_2023_cache/MapServer`, 20, "2021–23"),
  ],
  photoCredit: "Photos: PASDA, PEMA, USDA",
  dataCredit: { label: "Western Pennsylvania Regional Data Center", href: "https://data.wprdc.org" },
  addressCredit: "Addresses: Allegheny County",
  note: "Early plans are development applications, which come before the building permit.",
  examples: [
    { label: "55 27th Street", district: "Pittsburgh", lat: 40.457309, lon: -79.978222 },
    { label: "1318 Grandview Avenue", district: "Pittsburgh", lat: 40.438732, lon: -80.019936 },
    { label: "128 Auburn Street", district: "Pittsburgh", lat: 40.463096, lon: -79.916201 },
    { label: "524 Elora Way", district: "Pittsburgh", lat: 40.469421, lon: -79.933987 },
  ],
};
