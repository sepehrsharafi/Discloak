import type { Map } from "maplibre-gl";
import { animate } from "motion/react";
import type { LatLon } from "@/cities/types";
import { boundsAround } from "@/lib/geo";
import type { Look } from "./outline";
import { createProgram } from "@/lib/webgl";
import { addOverlay, WHOLE_SCREEN } from "./overlay";

const LINE_WIDTH = 2.5;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 u_center;
uniform float u_radius;
uniform float u_line;
uniform vec3 u_look; // How strong the veil is, how strong the line is, and how white that line is.
out vec4 color;
const vec3 COBALT = vec3(42.0, 49.0, 255.0) / 255.0;
void main() {
  float beyond = distance(gl_FragCoord.xy, u_center) - u_radius;
  float veil = clamp(beyond + 0.5, 0.0, 1.0) * u_look.x;
  float line = clamp(u_line * 0.5 - abs(beyond) + 0.5, 0.0, 1.0) * u_look.y;
  vec3 ink = mix(COBALT, vec3(1.0), u_look.z);
  color = vec4(ink * line + COBALT * veil * (1.0 - line), line + veil * (1.0 - line));
}`;

type Strengths = [veil: number, line: number, white: number];

const strengths: Record<Look, Strengths> = { map: [0.13, 1, 0], photo: [0, 1, 1], none: [0, 0, 0] };

function createTools(gl: WebGL2RenderingContext) {
  const program = createProgram(gl, WHOLE_SCREEN, FRAGMENT);
  const at = (name: string) => gl.getUniformLocation(program, name);
  return { program, center: at("u_center"), radius: at("u_radius"), line: at("u_line"), look: at("u_look") };
}

/** The circle around an address, with a veil over everything outside it. */
export class Circle {
  private shape: { center: LatLon; radius: number } | null = null;
  private look: Strengths = [...strengths.none];
  private fading?: ReturnType<typeof animate>;
  private repaint: () => void;

  constructor(private map: Map) {
    this.repaint = addOverlay(map, {
      // Photos are laid right below this layer. See `aerial-photos.tsx`.
      id: "spot-veil", below: "house-number", create: createTools, draw: (gl, tools, pixels) => this.render(gl, tools, pixels),
    });
  }

  /** Moves the circle, or takes it away. */
  draw(center: LatLon, radius: number): void;
  draw(nothing: null): void;
  draw(center: LatLon | null, radius = 0) {
    this.shape = center && { center, radius };
    this.repaint();
  }

  fadeTo(look: Look) {
    const [from, to] = [this.look, strengths[look]];
    this.fading?.stop();
    this.fading = animate(0, 1, {
      duration: 0.7,
      ease: "easeOut",
      onUpdate: (share) => {
        this.look = from.map((strength, i) => strength + (to[i] - strength) * share) as Strengths;
        this.repaint();
      },
    });
  }

  private render(gl: WebGL2RenderingContext, tools: ReturnType<typeof createTools>, pixels: number) {
    const { shape, map, look } = this;
    if (!shape || (look[0] === 0 && look[1] === 0)) return;
    const { lat, lon } = shape.center;
    const center = map.project([lon, lat]);
    const edge = map.project([boundsAround(shape.center, shape.radius).east, lat]);

    gl.useProgram(tools.program);
    // The graphics card counts from the bottom up.
    gl.uniform2f(tools.center, center.x * pixels, gl.drawingBufferHeight - center.y * pixels);
    gl.uniform1f(tools.radius, (edge.x - center.x) * pixels);
    gl.uniform1f(tools.line, LINE_WIDTH * pixels);
    gl.uniform3f(tools.look, ...look);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

const circles = new WeakMap<Map, Circle>();

/** Every map has one, which stays while screens come and go. */
export function circleOn(map: Map) {
  let circle = circles.get(map);
  if (!circle) circles.set(map, (circle = new Circle(map)));
  return circle;
}
