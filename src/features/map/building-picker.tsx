"use client";

import type { FeatureCollection, Polygon } from "geojson";
import type { GeoJSONSource, Map, MapMouseEvent } from "maplibre-gl";
import { useEffect } from "react";
import type { City, LatLon } from "@/cities/types";
import { contains } from "@/lib/geo";
import { buildingUnder } from "./building-under";
import { useMap } from "./map-context";

const HOVERED = "hovered-building";
/** From here on single buildings are big enough to mean one of them. */
const CLOSE = 15;

const nothing: FeatureCollection = { type: "FeatureCollection", features: [] };

function addLayer(map: Map) {
  if (map.getSource(HOVERED)) return;
  map.addSource(HOVERED, { type: "geojson", data: nothing });
  map.addLayer(
    { id: HOVERED, type: "fill", source: HOVERED, paint: { "fill-color": "#ff2478", "fill-opacity": 0.28 } },
    "house-number",
  );
}

type Props = { city: City; onPick: (point: LatLon) => void };

/** Point at a building and it lights up, click it and it becomes the one you look at. */
export function BuildingPicker({ city, onPick }: Props) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    addLayer(map);
    const canvas = map.getCanvas();

    /** The corners of the building that is lit. Everything sent to the map makes it draw again, so the same one is not sent twice. */
    let lit = "";
    const highlight = (building?: Polygon) => {
      const corners = building ? JSON.stringify(building.coordinates) : "";
      if (corners === lit) return;
      lit = corners;
      map.getSource<GeoJSONSource>(HOVERED)?.setData(building ? { type: "Feature", properties: {}, geometry: building } : nothing);
    };
    const buildingAt = ({ point, lngLat }: MapMouseEvent) => {
      if (map.getZoom() < CLOSE) return;
      const shapes = map.queryRenderedFeatures(point, { layers: ["building"] }).map(({ geometry }) => geometry);
      return buildingUnder(shapes, { lat: lngLat.lat, lon: lngLat.lng });
    };

    function pick({ lngLat, originalEvent }: MapMouseEvent) {
      const point = { lat: lngLat.lat, lon: lngLat.lng };
      // Marks lie inside the map's element too, and have clicks of their own.
      if (originalEvent.target !== canvas) return;
      if (map!.getZoom() < CLOSE || !contains(city.bounds, point)) return;
      onPick(point);
    }

    const listeners = [
      map.on("mousemove", (event) => {
        const building = buildingAt(event);
        canvas.style.cursor = building ? "pointer" : "";
        highlight(building);
      }),
      map.on("mouseout", () => highlight()),
      map.on("click", pick),
    ];
    return () => {
      canvas.style.cursor = "";
      highlight();
      listeners.forEach((listener) => listener.unsubscribe());
    };
  }, [map, city, onPick]);

  return null;
}
