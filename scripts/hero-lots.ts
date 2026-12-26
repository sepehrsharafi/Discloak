/**
 * Where each city keeps the outlines of its lots, so the start screen can color
 * a building site exactly. All of them are public maps.
 */
import { lotShape } from "../src/cities/new-york/lot-map";
import { ask, under } from "../src/cities/shared/arcgis";
import { opendatasoft } from "../src/cities/shared/opendatasoft";
import { request } from "../src/cities/shared/request";
import type { Geometry } from "../src/cities/shared/shapes";
import { openDataPortal } from "../src/cities/shared/socrata";
import type { LatLon } from "../src/cities/types";
import { boundsAround, circleRing } from "../src/lib/geo";

/** Meters. Stands for a site whose outline nobody publishes. */
const CIRCLE = 26;
/** Square meters. A tower needs more, so a smaller lot is only one of several the site is made of. */
const SMALLEST = 350;

/** Corners as longitude and latitude. The first ring is the outline, the others are holes. */
export type Rings = number[][][];

type LotMap = (point: LatLon) => Promise<Rings | null>;

const ringsOf = (shape?: Geometry): Rings | null => (shape ? (shape.type === "Polygon" ? shape.coordinates : shape.coordinates.flat()) : null);

const arcgis =
  (layer: string): LotMap =>
  async (point) => {
    // Without a limit on the rows, which the server of Sydney does not understand.
    const { features } = await ask<{ features: { geometry: { rings: Rings } }[] }>(layer, { ...under(point), outSR: "4326", outFields: "" }, 20_000);
    return features[0]?.geometry.rings ?? null;
  };

const portal =
  (host: string, dataset: string, column: string): LotMap =>
  async ({ lat, lon }) => {
    const where = `intersects(${column}, geom'POINT(${lon} ${lat})')`;
    const [found] = await opendatasoft(host).fetchRecords<Record<string, { geometry: Geometry }>>(dataset, { where, limit: "1" });
    return ringsOf(found?.[column]?.geometry);
  };

const sanFrancisco: LotMap = async ({ lat, lon }) => {
  const where = `intersects(shape, 'POINT(${lon} ${lat})')`;
  const [found] = await openDataPortal("data.sfgov.org").fetchRows<{ shape: Geometry }>("acdm-wktn", { select: "shape", where, limit: 1 });
  return ringsOf(found?.shape);
};

const france: LotMap = async ({ lat, lon }) => {
  const geom = JSON.stringify({ type: "Point", coordinates: [lon, lat] });
  const response = await request(`https://apicarto.ign.fr/api/cadastre/parcelle?${new URLSearchParams({ geom })}`, { timeout: 20_000 });
  return ringsOf(((await response.json()) as { features?: { geometry: Geometry }[] }).features?.[0]?.geometry);
};

const lotMaps: Record<string, LotMap> = {
  "los-angeles": arcgis("https://public.gis.lacounty.gov/public/rest/services/LACounty_Cache/LACounty_Parcel/MapServer/0"),
  "san-francisco": sanFrancisco,
  boston: arcgis("https://gisportal.boston.gov/arcgis/rest/services/Parcels/Parcels_current/FeatureServer/0"),
  seattle: arcgis("https://gismaps.kingcounty.gov/arcgis/rest/services/Property/KingCo_Parcels/MapServer/0"),
  philadelphia: arcgis("https://services.arcgis.com/fLeGjb7u4uXqeF9q/arcgis/rest/services/PWD_PARCELS/FeatureServer/0"),
  washington: arcgis("https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Property_and_Land_WebMercator/MapServer/40"),
  nashville: arcgis("https://services2.arcgis.com/HdTo6HJqh92wn4D8/arcgis/rest/services/Parcels_view/FeatureServer/0"),
  toronto: arcgis("https://gis.toronto.ca/arcgis/rest/services/cot_geospatial27/MapServer/36"),
  vancouver: portal("opendata.vancouver.ca", "property-parcel-polygons", "geom"),
  paris: france,
  lyon: france,
  marseille: france,
  sydney: arcgis("https://maps.six.nsw.gov.au/arcgis/rest/services/public/NSW_Cadastre/MapServer/9"),
  melbourne: portal("data.melbourne.vic.gov.au", "property-boundaries", "json_geometry"),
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
