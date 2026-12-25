import type { Map } from "maplibre-gl";
import type { LatLon } from "@/cities/types";

type Held = { element: HTMLElement; at: [lon: number, lat: number] };

/**
 * Holds everything that is pinned to the map in one element. While the map is
 * only dragged, that one moves as a whole, which the graphics card does without
 * drawing a single pin again. Zooming pulls the pins apart, so then each of
 * them moves by itself.
 */
class PinLayer {
  readonly element = document.createElement("div");
  private pins = new Set<Held>();
  private zoom = NaN;
  /** A point on the map, and where it was on the screen when the pins were last put in place. */
  private anchor: { at: [number, number]; x: number; y: number } = { at: [0, 0], x: 0, y: 0 };
  private shift = { x: 0, y: 0 };

  constructor(private map: Map) {
    this.element.className = "absolute top-0 left-0 will-change-transform";
    map.getCanvasContainer().append(this.element);
    this.placeAll();
    map.on("move", () => (map.getZoom() === this.zoom ? this.follow() : this.placeAll()));
    map.on("resize", () => this.placeAll());
  }

  /** Keeps an element at a place on the map, until the returned function is called. */
  hold(element: HTMLElement, { lat, lon }: LatLon) {
    const pin: Held = { element, at: [lon, lat] };
    this.pins.add(pin);
    this.place(pin);
    return () => {
      this.pins.delete(pin);
    };
  }

  private place({ element, at }: Held) {
    const { x, y } = this.map.project(at);
    element.style.transform = `translate(${x - this.shift.x}px, ${y - this.shift.y}px)`;
  }

  private placeAll() {
    const { lng, lat } = this.map.getCenter();
    const { x, y } = this.map.project([lng, lat]);
    this.zoom = this.map.getZoom();
    this.anchor = { at: [lng, lat], x, y };
    this.moveTo(0, 0);
    this.pins.forEach((pin) => this.place(pin));
  }

  private follow() {
    const { x, y } = this.map.project(this.anchor.at);
    this.moveTo(x - this.anchor.x, y - this.anchor.y);
  }

  private moveTo(x: number, y: number) {
    this.shift = { x, y };
    this.element.style.transform = `translate(${x}px, ${y}px)`;
  }
}

const layers = new WeakMap<Map, PinLayer>();

/** Every map has one, which stays while screens come and go. */
export function pinsOn(map: Map) {
  let layer = layers.get(map);
  if (!layer) layers.set(map, (layer = new PinLayer(map)));
  return layer;
}
