import type { City } from "../types";
import { drawn } from "../united-states/photos";

const FLORIDA = "https://ca.dep.state.fl.us/image/rest/services";

export const orlando: City = {
  id: "orlando",
  name: "Orlando",
  country: "United States",
  timeZone: "America/New_York",
  center: { lat: 28.5384, lon: -81.3789 },
  bounds: { south: 28.34, west: -81.51, north: 28.62, east: -81.22 },
  supports: { workWindows: false, owners: false, lobbying: false },
  photoYears: [
    drawn(2004, `${FLORIDA}/MISC/DOQQ_2004/ImageServer`, 17),
    drawn(2008, `${FLORIDA}/FDOT_Yearly_Aerials/Aerial_Imagery_2008/ImageServer`, 18),
    drawn(2017, `${FLORIDA}/FDOT_Yearly_Aerials/Aerial_Imagery_2017/ImageServer`, 19),
    drawn(2021, `${FLORIDA}/FDOT_Yearly_Aerials/Aerial_Imagery_2021/ImageServer`, 19),
  ],
  hasOldPhotosOnly: true,
  photoCredit: "Photos: USGS, Florida Department of Transportation",
  dataCredit: { label: "City of Orlando Open Data", href: "https://data.cityoforlando.net" },
  note: "These records cover the City of Orlando only, not the resorts to the southwest.",
  examples: [
    { label: "705 East Pine Street", district: "Orlando", lat: 28.541569, lon: -81.368107 },
    { label: "723 Jernigan Avenue", district: "Orlando", lat: 28.533874, lon: -81.391844 },
    { label: "833 Park Lake Court", district: "Orlando", lat: 28.555875, lon: -81.371844 },
    { label: "1004 Lancaster Drive", district: "Orlando", lat: 28.523467, lon: -81.36562 },
  ],
};
