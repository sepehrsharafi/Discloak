import type { ExpressionSpecification, LayerSpecification, Map, StyleSpecification } from "maplibre-gl";

type Palette = Record<
  "land" | "park" | "water" | "building" | "road" | "rail" | "label" | "halo" | "waterLabel",
  string
>;

const day: Palette = {
  land: "#f1f2fb",
  park: "#c8f5d6",
  water: "#b4e0ff",
  building: "#dcdff2",
  road: "#ffffff",
  rail: "#c9cce6",
  label: "#4a4d72",
  halo: "#ffffff",
  waterLabel: "#2f74b8",
};

const night: Palette = {
  land: "#15123f",
  park: "#18204f",
  water: "#0a0829",
  building: "#211d58",
  road: "#2d2970",
  rail: "#2a2668",
  label: "#8f8bd8",
  halo: "#15123f",
  waterLabel: "#4c4a94",
};

const TINT_DURATION = 700;

const byZoom = (...stops: number[]): ExpressionSpecification => [
  "interpolate", ["exponential", 1.6], ["zoom"], ...stops,
];

/** Paint colors, by layer and property. The same list draws day and night. */
const tints: Record<string, Record<string, keyof Palette>> = {
  land: { "background-color": "land" },
  landcover: { "fill-color": "park" },
  park: { "fill-color": "park" },
  water: { "fill-color": "water" },
  building: { "fill-color": "building" },
  "road-minor": { "line-color": "road" },
  "road-major": { "line-color": "road" },
  rail: { "line-color": "rail" },
  "house-number": { "text-color": "label", "text-halo-color": "halo" },
  "road-name": { "text-color": "label", "text-halo-color": "halo" },
  "water-name": { "text-color": "waterLabel", "text-halo-color": "water" },
  place: { "text-color": "label", "text-halo-color": "halo" },
};

function layers(font: string[]): LayerSpecification[] {
  const base = { source: "city" } as const;
  return [
    { id: "land", type: "background" },
    {
      ...base, id: "landcover", type: "fill", "source-layer": "landcover",
      filter: ["in", ["get", "class"], ["literal", ["grass", "wood"]]],
    },
    { ...base, id: "park", type: "fill", "source-layer": "park" },
    { ...base, id: "water", type: "fill", "source-layer": "water" },
    {
      ...base, id: "rail", type: "line", "source-layer": "transportation", minzoom: 13,
      filter: ["all", ["==", ["get", "class"], "rail"], ["!=", ["get", "brunnel"], "tunnel"]],
      paint: { "line-width": 1.5 },
    },
    {
      ...base, id: "road-minor", type: "line", "source-layer": "transportation", minzoom: 12,
      filter: ["in", ["get", "class"], ["literal", ["minor", "service", "path"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-width": byZoom(12, 0.6, 16, ["match", ["get", "class"], "minor", 8, 2] as never, 20, ["match", ["get", "class"], "minor", 60, 12] as never),
      },
    },
    {
      ...base, id: "road-major", type: "line", "source-layer": "transportation",
      filter: [
        "all",
        ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary"]]],
        ["!=", ["get", "brunnel"], "tunnel"],
      ],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-width": byZoom(8, 0.6, 12, 2, 16, 14, 20, 90) },
    },
    { ...base, id: "building", type: "fill", "source-layer": "building", minzoom: 13 },
    {
      ...base, id: "house-number", type: "symbol", "source-layer": "housenumber", minzoom: 17.5,
      layout: { "text-field": ["get", "housenumber"], "text-font": font, "text-size": 11 },
      paint: { "text-halo-width": 1 },
    },
    {
      ...base, id: "road-name", type: "symbol", "source-layer": "transportation_name", minzoom: 13.5,
      layout: {
        "symbol-placement": "line",
        "text-field": ["get", "name"],
        "text-font": font,
        "text-size": byZoom(13, 10, 18, 14),
        "text-letter-spacing": 0.01,
      },
      paint: { "text-halo-width": 1.5 },
    },
    {
      ...base, id: "water-name", type: "symbol", "source-layer": "water_name",
      layout: {
        "text-field": ["get", "name"],
        "text-font": font,
        "text-size": 12,
        "text-max-width": 6,
      },
      paint: { "text-halo-width": 1 },
    },
    {
      ...base, id: "place", type: "symbol", "source-layer": "place", maxzoom: 15.5,
      filter: ["in", ["get", "class"], ["literal", ["city", "borough", "suburb", "neighbourhood", "quarter"]]],
      layout: {
        "text-field": ["get", "name"],
        "text-font": font,
        "text-size": ["match", ["get", "class"], ["city", "borough"], 18, "suburb", 14, 12],
        "text-max-width": 7,
      },
      paint: { "text-halo-width": 1.5 },
    },
  ];
}

export function createStyle(font: string[]): StyleSpecification {
  const tinted = layers(font).map((layer) => {
    const colors = Object.entries(tints[layer.id]).flatMap(([property, name]) => [
      [property, day[name]],
      [`${property}-transition`, { duration: TINT_DURATION }],
    ]);
    return { ...layer, paint: { ...layer.paint, ...Object.fromEntries(colors) } } as LayerSpecification;
  });
  return {
    version: 8,
    // No glyphs address: MapLibre then draws labels with the page's own font.
    sources: { city: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
    layers: tinted,
  };
}

/** Fades the map between day and night. */
export function tintMap(map: Map, time: "day" | "night") {
  const palette = time === "day" ? day : night;
  for (const [layer, properties] of Object.entries(tints)) {
    for (const [property, name] of Object.entries(properties)) {
      map.setPaintProperty(layer, property as never, palette[name] as never);
    }
  }
}
