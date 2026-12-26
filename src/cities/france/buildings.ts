import type { LatLon } from "../types";
import type { Geometry } from "../shared/shapes";

const MAP_SERVICE = "https://data.geopf.fr/wfs/ows";

/** The outline of one building on the national map. */
export type Building = {
  id: string;
  shape: Geometry;
  /** In meters. Unknown for a few. */
  height?: number;
  /** The day it was finished, or else the day it was first drawn on the map. */
  since?: string;
  /** A carport, a greenhouse or a shed. */
  isLight: boolean;
};

type Feature = {
  id: string;
  geometry: Geometry;
  properties: {
    hauteur?: number | null;
    date_d_apparition?: string | null;
    date_creation?: string | null;
    construction_legere: boolean;
    etat_de_l_objet: string;
  };
};

/** Every building that stands within some meters of a point, from the BD TOPO of the mapping agency IGN. */
export async function fetchBuildings({ lat, lon }: LatLon, radius: number): Promise<Building[]> {
  const query = new URLSearchParams({
    SERVICE: "WFS",
    VERSION: "2.0.0",
    REQUEST: "GetFeature",
    OUTPUTFORMAT: "application/json",
    TYPENAMES: "BDTOPO_V3:batiment",
    PROPERTYNAME: "geometrie,hauteur,date_d_apparition,date_creation,construction_legere,etat_de_l_objet",
    COUNT: "300",
    CQL_FILTER: `DWITHIN(geometrie,SRID=4326;POINT(${lon} ${lat}),${radius},meters)`,
  });
  const response = await fetch(`${MAP_SERVICE}?${query}`, { signal: AbortSignal.timeout(8_000) });
  if (!response.ok) throw new Error(`The map of buildings answered ${response.status}`);
  const { features } = (await response.json()) as { features: Feature[] };
  return features
    .filter(({ properties }) => properties.etat_de_l_objet === "En service")
    .map(({ id, geometry, properties }) => ({
      id,
      shape: geometry,
      height: properties.hauteur ?? undefined,
      since: (properties.date_d_apparition ?? properties.date_creation)?.slice(0, 10),
      isLight: properties.construction_legere,
    }));
}
