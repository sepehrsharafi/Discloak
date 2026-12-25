"use client";

import type { Feature, FeatureCollection } from "geojson";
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

    const highlight = (data: Feature | FeatureCollection) => map.getSource<GeoJSONSource>(HOVERED)?.setData(data);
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
        highlight(building ? { type: "Feature", properties: {}, geometry: building } : nothing);
      }),
      map.on("mouseout", () => highlight(nothing)),
      map.on("click", pick),
    ];
    return () => {
      canvas.style.cursor = "";
      if (map.getSource(HOVERED)) highlight(nothing);
      listeners.forEach((listener) => listener.unsubscribe());
    };
  }, [map, city, onPick]);

  return null;
}
