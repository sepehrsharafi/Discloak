import type { AerialPhoto, City } from "./types";

/** Today's satellite photos of the whole world, from whichever provider there is a key for. */
function worldwide(): AerialPhoto[] {
  // Next.js only fills these in when they are written out in full.
  const esri = process.env.NEXT_PUBLIC_ARCGIS_KEY;
  const tomtom = process.env.NEXT_PUBLIC_TOMTOM_KEY;
  if (esri) {
    // ArcGIS puts y before x.
    return [{
      tileUrl: `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${esri}`,
      maxZoom: 19,
    }];
  }
  if (tomtom) {
    return [{
      tileUrl: `https://api.tomtom.com/maps/orbis/display/satellite/tile/{z}/{x}/{y}?key=${tomtom}&apiVersion=2`,
      maxZoom: 19,
    }];
  }
  return [];
}

const satellite = worldwide();

/** Whose satellite photos those are. */
export const satelliteProvider = process.env.NEXT_PUBLIC_ARCGIS_KEY ? "Esri" : process.env.NEXT_PUBLIC_TOMTOM_KEY ? "TomTom" : undefined;

/** Whose photos `aerialOf` gives. The time slider always shows those of the city. */
export const aerialCredit = (city: City, isSliding: boolean) =>
  isSliding || aerialOf(city) === city.photoYears ? city.photoCredit : `Photos: ${satelliteProvider}`;

/** The city's own photos where it shares recent ones, and otherwise the satellite's. */
export function aerialOf(city: City): AerialPhoto[] {
  const prefersSatellite = city.photoYears.length === 0 || (city.hasOldPhotosOnly && satellite.length > 0);
  return prefersSatellite ? satellite : city.photoYears;
}
