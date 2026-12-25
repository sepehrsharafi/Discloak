import type { City, PhotoYear } from "../types";

/** Washington State's image server fits its photos to the map while you wait. */
const drawn = (year: number, service: string): PhotoYear => ({
  label: String(year),
  year,
  tileUrl: `https://imagery-public.watech.wa.gov/arcgis/rest/services/${service}/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpg&f=image`,
  maxZoom: 19,
});

export const seattle: City = {
  id: "seattle",
  name: "Seattle",
  country: "United States",
  timeZone: "America/Los_Angeles",
  center: { lat: 47.6085, lon: -122.3355 },
  bounds: { south: 47.49, west: -122.44, north: 47.735, east: -122.235 },
  supports: { workWindows: false, owners: false, lobbying: false },
  finishMonths: [
    { upTo: 2, months: [12, 21] },
    { upTo: 19, months: [13, 24] },
    { upTo: 99, months: [21, 36] },
    { upTo: Infinity, months: [24, 35] },
  ],
  // The city has many more years, but its server takes up to half a minute to fit those to the map.
  photoYears: [
    drawn(2002, "Municipality/Seattle_2002_1ft_color_wsps_83h_img"),
    drawn(2009, "Regional/PugetSound_2009_30cm_color_wsps_83h_img"),
    {
      label: "2025",
      year: 2025,
      // ArcGIS puts y before x.
      tileUrl: "https://gis.seattle.gov/basemap/rest/services/BaseMaps/WM_Aerial_2025_Extended/MapServer/tile/{z}/{y}/{x}",
      maxZoom: 20,
    },
  ],
  photoCredit: "Photos: City of Seattle, Washington State",
  dataCredit: { label: "City of Seattle Open Data", href: "https://data.seattle.gov" },
  note: "Early proposals are land use applications, which can still change. The rest are building permits.",
  examples: [
    { label: "621 Stewart Street", district: "Seattle", lat: 47.613949, lon: -122.336175 },
    { label: "4522 Roosevelt Way NE", district: "Seattle", lat: 47.662034, lon: -122.317211 },
    { label: "1225 East Spruce Street", district: "Seattle", lat: 47.603335, lon: -122.315645 },
    { label: "4200 South Webster Street", district: "Seattle", lat: 47.535552, lon: -122.280227 },
  ],
};
