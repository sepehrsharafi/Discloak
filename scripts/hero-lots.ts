/**
 * Where each city keeps the outlines of its lots, so the start screen can color
 * a building site exactly. All of them are public maps.
 */
import { lotShape } from "../src/cities/new-york/lot-map";
import type { LatLon } from "../src/cities/types";
import { boundsAround, circleRing } from "../src/lib/geo";

/** Meters. Stands for a site whose outline nobody publishes. */
const CIRCLE = 26;
/** Square meters. A tower needs more, so a smaller lot is only one of several the site is made of. */
const SMALLEST = 350;

/** Corners as longitude and latitude. The first ring is the outline, the others are holes. */
export type Rings = number[][][];

type LotMap = (point: LatLon) => Promise<Rings | null>;

async function ask(url: string, question: Record<string, string>) {
  const response = await fetch(`${url}?${new URLSearchParams(question)}`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

const arcgis =
  (layer: string): LotMap =>
  async ({ lat, lon }) => {
    const answer = await ask(`${layer}/query`, {
      geometry: `${lon},${lat}`, geometryType: "esriGeometryPoint", inSR: "4326", outSR: "4326",
      spatialRel: "esriSpatialRelIntersects", outFields: "", returnGeometry: "true", f: "json",
    });
    if (answer.error) throw new Error(`${layer}: ${answer.error.message}`);
    return answer.features?.[0]?.geometry?.rings ?? null;
  };

type Shape = { type: "Polygon"; coordinates: Rings } | { type: "MultiPolygon"; coordinates: Rings[] };
const ringsOf = (shape?: Shape) => (shape ? (shape.type === "Polygon" ? shape.coordinates : shape.coordinates.flat()) : null);

const opendatasoft =
  (site: string, dataset: string, column: string): LotMap =>
  async ({ lat, lon }) => {
    const { results } = await ask(`${site}/api/explore/v2.1/catalog/datasets/${dataset}/records`, {
      where: `intersects(${column}, geom'POINT(${lon} ${lat})')`, limit: "1",
    });
    return ringsOf(results?.[0]?.[column]?.geometry);
  };

const socrata =
  (url: string, column: string): LotMap =>
  async ({ lat, lon }) => {
    const [found] = await ask(url, { $where: `intersects(${column}, 'POINT(${lon} ${lat})')`, $limit: "1" });
    return ringsOf(found?.[column]);
  };

const france: LotMap = async ({ lat, lon }) => {
  const { features } = await ask("https://apicarto.ign.fr/api/cadastre/parcelle", {
    geom: JSON.stringify({ type: "Point", coordinates: [lon, lat] }),
  });
  return ringsOf(features?.[0]?.geometry);
};

const lotMaps: Record<string, LotMap> = {
  "los-angeles": arcgis("https://public.gis.lacounty.gov/public/rest/services/LACounty_Cache/LACounty_Parcel/MapServer/0"),
  "san-francisco": socrata("https://data.sfgov.org/resource/acdm-wktn.json", "shape"),
  boston: arcgis("https://gisportal.boston.gov/arcgis/rest/services/Parcels/Parcels_current/FeatureServer/0"),
  seattle: arcgis("https://gismaps.kingcounty.gov/arcgis/rest/services/Property/KingCo_Parcels/MapServer/0"),
  philadelphia: arcgis("https://services.arcgis.com/fLeGjb7u4uXqeF9q/arcgis/rest/services/PWD_PARCELS/FeatureServer/0"),
  washington: arcgis("https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Property_and_Land_WebMercator/MapServer/40"),
  nashville: arcgis("https://services2.arcgis.com/HdTo6HJqh92wn4D8/arcgis/rest/services/Parcels_view/FeatureServer/0"),
  toronto: arcgis("https://gis.toronto.ca/arcgis/rest/services/cot_geospatial27/MapServer/36"),
  vancouver: opendatasoft("https://opendata.vancouver.ca", "property-parcel-polygons", "geom"),
  paris: france,
  lyon: france,
  marseille: france,
  sydney: arcgis("https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Cadastre/MapServer/9"),
  melbourne: opendatasoft("https://data.melbourne.vic.gov.au", "property-boundaries", "json_geometry"),
};

function squareMeters(rings: Rings) {
  const [[lon, lat]] = rings[0];
  const { north, east } = boundsAround({ lat, lon }, 1);
  const twice = rings.flatMap((ring) =>
    ring.slice(1).map(([x, y], i) => ((ring[i][0] - lon) * (y - lat) - (x - lon) * (ring[i][1] - lat)) / ((east - lon) * (north - lat))),
  );
  return Math.abs(twice.reduce((sum, part) => sum + part, 0)) / 2;
}

/** The outline of a building site, or a circle where there is none. */
export async function outlineOf(cityId: string, point: LatLon, lotId?: string): Promise<Rings> {
  // The addresses of New York lie on the street, but its projects come with the number of their lot.
  if (cityId === "new-york" && lotId) return lotShape(lotId);
  const found = await lotMaps[cityId]?.(point).catch((error: Error) => console.warn(`${cityId}: ${error.message}`));
  return found && squareMeters(found) >= SMALLEST ? found : [circleRing(point, CIRCLE, 48)];
}
