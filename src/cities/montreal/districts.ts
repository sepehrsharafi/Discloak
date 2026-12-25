import type { LatLon } from "../types";
import { type Boundary, nameAt, type Shape } from "../canada-east/boundaries";
import { portals } from "../canada-east/ckan";
import { request } from "../canada-east/request";
import { slugify } from "@/lib/text";

/** The 19 arrondissements, spelled the way the city does. Its datasets vary in dashes and spaces. */
const DISTRICTS = new Map(
  [
    "Ahuntsic-Cartierville", "Anjou", "Côte-des-Neiges–Notre-Dame-de-Grâce", "L'Île-Bizard–Sainte-Geneviève", "Lachine",
    "LaSalle", "Le Plateau-Mont-Royal", "Le Sud-Ouest", "Mercier–Hochelaga-Maisonneuve", "Montréal-Nord", "Outremont",
    "Pierrefonds-Roxboro", "Rivière-des-Prairies–Pointe-aux-Trembles", "Rosemont–La Petite-Patrie", "Saint-Laurent",
    "Saint-Léonard", "Verdun", "Ville-Marie", "Villeray–Saint-Michel–Parc-Extension",
  ].map((name) => [slugify(name), name]),
);

/** Undefined for the other towns on the island, such as Westmount. */
export const districtName = (name: string) => DISTRICTS.get(slugify(name));

const LIMITS =
  "/dataset/9797a946-9da8-41ec-8815-f6b276dec7e9/resource/e18bfd07-edc8-4ce8-8a5a-3b617662a794" +
  "/download/limites-administratives-agglomeration.geojson";
const NEIGHBOURHOODS =
  "/dataset/c8f37ad6-16ff-4cdc-9e5a-e47898656fc9/resource/9f68405f-c658-42e1-a786-cb43a29e344e" +
  "/download/quartiers_sociologiques_2014.geojson";

async function fetchBoundaries<Properties>(path: string, nameOf: (properties: Properties) => string | undefined) {
  const response = await request(portals.montreal + path, { timeout: 30_000 });
  const { features } = (await response.json()) as { features: { properties: Properties; geometry: Shape }[] };
  return features.flatMap(({ properties, geometry }): Boundary[] => {
    const name = nameOf(properties);
    return name ? [{ name, shape: geometry }] : [];
  });
}

let districts: Promise<Boundary[]> | undefined;

/** The arrondissement at a point. The boundaries are kept, because every address search needs them. */
export async function districtAt(point: LatLon) {
  districts ??= fetchBoundaries<{ NOM: string }>(LIMITS, ({ NOM }) => districtName(NOM));
  try {
    return nameAt(await districts, point);
  } catch (error) {
    districts = undefined;
    throw error;
  }
}

export const fetchNeighbourhoods = () =>
  // "Nord-Ouest de l'Ile de Montréal" is a service area, not a name anyone uses for a neighborhood.
  fetchBoundaries<{ Q_sociologique: string }>(NEIGHBOURHOODS, ({ Q_sociologique }) =>
    Q_sociologique.startsWith("Nord-Ouest") ? undefined : Q_sociologique.replace("Pointe Saint", "Pointe-Saint").replace("Côte Saint", "Côte-Saint"),
  );
