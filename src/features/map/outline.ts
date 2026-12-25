import type { Feature, FeatureCollection } from "geojson";
import type { GeoJSONSource, Map } from "maplibre-gl";

type Ring = [number, number][];
/** How an outline shows: on the tinted map, on a plain photo, or not at all. */
export type Look = "map" | "photo" | "none";

const WHOLE_WORLD: Ring = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
const nothing: FeatureCollection = { type: "FeatureCollection", features: [] };

/** A line around a part of the map, with a veil over everything outside it. */
export function addOutline(map: Map, id: string) {
  if (map.getSource(id)) return;
  map.addSource(id, { type: "geojson", data: nothing });
  map.addLayer(
    {
      id: `${id}-veil`, type: "fill", source: id, filter: ["==", ["get", "part"], "veil"],
      paint: { "fill-color": "#2a31ff", "fill-opacity": 0, "fill-opacity-transition": { duration: 700 } },
    },
    "house-number",
  );
  map.addLayer({
    id: `${id}-edge`, type: "line", source: id, filter: ["==", ["get", "part"], "edge"],
    layout: { "line-join": "round" },
    paint: {
      "line-color": "#2a31ff", "line-width": 2.5, "line-opacity": 0,
      "line-color-transition": { duration: 700 }, "line-opacity-transition": { duration: 700 },
    },
  });
}

/** Moves the outline to a closed ring of [lon, lat] points, or takes it away. */
export function drawOutline(map: Map, id: string, ring: Ring | null) {
  const part = (name: string, geometry: Feature["geometry"]): Feature => ({ type: "Feature", properties: { part: name }, geometry });
  map.getSource<GeoJSONSource>(id)?.setData(
    ring
      ? {
          type: "FeatureCollection",
          features: [
            part("veil", { type: "Polygon", coordinates: [WHOLE_WORLD, ring] }),
            part("edge", { type: "LineString", coordinates: ring }),
          ],
        }
      : nothing,
  );
}

export function styleOutline(map: Map, id: string, look: Look) {
  if (!map.getLayer(`${id}-veil`)) return;
  map.setPaintProperty(`${id}-veil`, "fill-opacity", look === "map" ? 0.13 : 0);
  map.setPaintProperty(`${id}-edge`, "line-opacity", look === "none" ? 0 : 1);
  map.setPaintProperty(`${id}-edge`, "line-color", look === "photo" ? "#ffffff" : "#2a31ff");
}
