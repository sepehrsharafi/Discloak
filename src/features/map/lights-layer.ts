import type { Map } from "maplibre-gl";
import type { LatLon } from "@/cities/types";
import { boundsAround, distanceBetween } from "@/lib/geo";
import { toMercator } from "@/lib/mercator";
import { createProgram } from "@/lib/webgl";
import { addOverlay, WHOLE_SCREEN } from "./overlay";

/** In pixels: each light, and the glow around it. */
const LIGHT = 4;
const GLOW = 18;
const WAVE_WIDTH = 2;
/**
 * How many pixels of the glows are drawn for one on the page. Nobody sees that
 * they are this few, because a glow has no edges. Thousands of them lie on top
 * of each other, which at full size is too much for a phone.
 */
const GLOW_PIXELS = 0.5;
/** The corners of the wave, all the way around. */
const WAVE_STEPS = 128;
/** How far the wave goes past the last building, so that one settles too. */
const BEYOND = 1.14;
/** One world is this many pixels wide at zoom 0. */
const WORLD = 512;

/** A square around each building the wave has passed. New ones flare up, then settle. */
const LIGHT_VERTEX = `#version 300 es
in vec2 a_place;
in float a_delay;
uniform vec2 u_screen;
uniform vec2 u_origin;
uniform float u_scale;
uniform float u_wave;
uniform float u_size;
out vec2 v_from;
out float v_radius;
void main() {
  float since = u_wave - a_delay;
  float flare = since < 0.03 ? max(since, 0.0) / 0.03 * 2.2 : mix(2.2, 1.0, min((since - 0.03) / 0.11, 1.0));
  v_radius = u_size * flare;
  vec2 corner = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2.0 - 1.0;
  v_from = corner * (v_radius > 0.0 ? v_radius + 1.0 : 0.0);
  vec2 at = (u_origin + a_place * u_scale + v_from) / u_screen;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}`;

const YELLOW = "const vec3 YELLOW = vec3(255.0, 226.0, 31.0) / 255.0;";

/** Only a thin band around the wave, because most of the screen has nothing of it. */
const WAVE_VERTEX = `#version 300 es
uniform vec2 u_screen;
uniform vec2 u_center;
uniform float u_radius;
uniform float u_line;
out vec2 v_from;
void main() {
  float angle = float(gl_VertexID >> 1) / ${WAVE_STEPS}.0 * 6.28318531;
  // Its sides are straight, so they need a little more room the longer they are.
  float room = u_line * 0.5 + 1.0 + u_radius * 0.0004;
  v_from = vec2(cos(angle), sin(angle)) * max(u_radius + (float(gl_VertexID & 1) * 2.0 - 1.0) * room, 0.0);
  vec2 at = (u_center + v_from) / u_screen;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}`;

const LIGHT_FRAGMENT = `#version 300 es
precision highp float;
uniform bool u_glows;
in vec2 v_from;
in float v_radius;
out vec4 color;
${YELLOW}
void main() {
  float reach = length(v_from);
  float strength = u_glows ? 0.5 * smoothstep(0.0, 1.0, 1.0 - reach / v_radius) : clamp(v_radius - reach + 0.5, 0.0, 1.0);
  color = vec4(YELLOW, 1.0) * strength;
}`;

const WAVE_FRAGMENT = `#version 300 es
precision highp float;
uniform float u_radius;
uniform float u_line;
uniform float u_strength;
in vec2 v_from;
out vec4 color;
${YELLOW}
void main() {
  float beyond = abs(length(v_from) - u_radius);
  color = vec4(YELLOW, 1.0) * clamp(u_line * 0.5 - beyond + 0.5, 0.0, 1.0) * u_strength;
}`;

/** Lays the picture of all the glows over the map. */
const GLOWS_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D u_picture;
uniform vec2 u_screen;
out vec4 color;
void main() {
  color = texture(u_picture, gl_FragCoord.xy / u_screen);
}`;

/** An empty picture to draw on, of no size yet. */
function createPicture(gl: WebGL2RenderingContext) {
  const [frame, texture] = [gl.createFramebuffer(), gl.createTexture()];
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  return { frame, texture, width: 0, height: 0 };
}

/** Finds each uniform once, because asking the graphics card makes everything wait. */
function uniformsOf<Name extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, names: Name[]) {
  return Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, `u_${name}`)])) as Record<Name, WebGLUniformLocation | null>;
}

function createTools(gl: WebGL2RenderingContext) {
  const lights = createProgram(gl, LIGHT_VERTEX, LIGHT_FRAGMENT);
  const wave = createProgram(gl, WAVE_VERTEX, WAVE_FRAGMENT);
  const glows = createProgram(gl, WHOLE_SCREEN, GLOWS_FRAGMENT);
  const [corners, buffer, order] = [gl.createVertexArray(), gl.createBuffer(), gl.createBuffer()];
  gl.bindVertexArray(corners);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  for (const [name, size, offset] of [["a_place", 2, 0], ["a_delay", 1, 8]] as const) {
    const at = gl.getAttribLocation(lights, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 12, offset);
  }
  gl.bindVertexArray(null);
  return {
    lights, wave, glows, corners, buffer, order,
    light: uniformsOf(gl, lights, ["screen", "origin", "scale", "wave", "size", "glows"]),
    ring: uniformsOf(gl, wave, ["screen", "center", "radius", "line", "strength"]),
    whole: uniformsOf(gl, glows, ["screen"]),
    picture: createPicture(gl),
    loaded: null as Scene | null,
  };
}

type Tools = ReturnType<typeof createTools>;

type Scene = {
  origin: LatLon;
  /** How far away the last building is, in meters. */
  reach: number;
  /** The closest first, which is the order the wave gets to them. */
  lights: Light[];
};

/** Where a building is from the origin, as shares of the world, and when the wave gets there. */
type Light = { x: number; y: number; delay: number; /** Its place in the list. */ index: number };

/** All the lights in one piece, four corners each. One by one, thousands of them would keep a phone busy even while they are dark. */
function load(gl: WebGL2RenderingContext, { buffer, order }: Tools, { lights }: Scene) {
  const corners = new Float32Array(lights.length * 12);
  const triangles = new Uint32Array(lights.length * 6);
  lights.forEach(({ x, y, delay }, light) => {
    for (let corner = 0; corner < 4; corner++) corners.set([x, y, delay], (light * 4 + corner) * 3);
    triangles.set([0, 1, 2, 2, 1, 3].map((corner) => light * 4 + corner), light * 6);
  });
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
}

/** The linked buildings at night, and the wave that switches them on. */
export class Lights {
  private scene: Scene | null = null;
  /** How far the wave has come, from 0 to 1. */
  private share = 0;
  private repaint: () => void;

  constructor(private map: Map) {
    this.repaint = addOverlay(map, {
      id: "linked-lights", create: createTools,
      prepare: (gl, tools, pixels) => this.drawGlows(gl, tools, pixels),
      draw: (gl, tools, pixels) => this.render(gl, tools, pixels),
    });
  }

  show(origin: LatLon, buildings: LatLon[]) {
    const distances = buildings.map((building) => distanceBetween(origin, building));
    // One by one, because there can be thousands.
    const reach = distances.reduce((most, distance) => Math.max(most, distance), 1);
    const middle = toMercator(origin);
    const lights = buildings.map((building, index): Light => {
      const { x, y } = toMercator(building);
      return { x: x - middle.x, y: y - middle.y, delay: distances[index] / reach, index };
    });
    this.scene = { origin, reach, lights: lights.sort((a, b) => a.delay - b.delay) };
    this.spread(0);
  }

  spread(share: number) {
    this.share = share;
    this.repaint();
  }

  hide() {
    this.scene = null;
    this.repaint();
  }

  /** Which building has its light at a point on the screen, by its place in the list. */
  at({ x, y }: { x: number; y: number }): number | undefined {
    if (!this.scene) return undefined;
    const { origin, scale } = this.view(this.scene);
    let [closest, least]: [number | undefined, number] = [undefined, GLOW];
    for (const light of this.scene.lights) {
      const away = Math.hypot(origin.x + light.x * scale - x, origin.y + light.y * scale - y);
      if (away < least) [closest, least] = [light.index, away];
    }
    return closest;
  }

  private view({ origin: { lat, lon } }: Scene) {
    return { origin: this.map.project([lon, lat]), scale: WORLD * 2 ** this.map.getZoom() };
  }

  /** Every light at once, on whatever is drawn on right now. */
  private drawLights(gl: WebGL2RenderingContext, tools: Tools, scene: Scene, glows: boolean, pixels: number, width: number, height: number) {
    const { light } = tools;
    const { origin, scale } = this.view(scene);
    const wave = this.share * BEYOND;
    const dark = scene.lights.findIndex(({ delay }) => delay >= wave);
    const lit = dark < 0 ? scene.lights.length : dark;
    if (lit === 0) return;
    gl.useProgram(tools.lights);
    gl.bindVertexArray(tools.corners);
    if (tools.loaded !== scene) {
      load(gl, tools, scene);
      tools.loaded = scene;
    }
    gl.uniform2f(light.screen, width, height);
    gl.uniform2f(light.origin, origin.x * pixels, origin.y * pixels);
    gl.uniform1f(light.scale, scale * pixels);
    gl.uniform1f(light.wave, wave);
    gl.uniform1i(light.glows, Number(glows));
    gl.uniform1f(light.size, (glows ? GLOW : LIGHT) * pixels);
    gl.drawElements(gl.TRIANGLES, lit * 6, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  }

  private drawGlows(gl: WebGL2RenderingContext, tools: Tools, pixels: number) {
    const { scene, map } = this;
    if (!scene) return;
    const { picture } = tools;
    const { width: across, height: down } = map.getCanvas();
    const share = GLOW_PIXELS / pixels;
    const [width, height] = [Math.ceil(across * share), Math.ceil(down * share)];
    gl.bindFramebuffer(gl.FRAMEBUFFER, picture.frame);
    if (picture.width !== width || picture.height !== height) {
      gl.bindTexture(gl.TEXTURE_2D, picture.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture.texture, 0);
      Object.assign(picture, { width, height });
    }
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.drawLights(gl, tools, scene, true, GLOW_PIXELS, across * share, down * share);
  }

  private render(gl: WebGL2RenderingContext, tools: Tools, pixels: number) {
    const { scene, share, map } = this;
    if (!scene) return;
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;

    if (share < 1) {
      const { ring } = tools;
      const { origin } = this.view(scene);
      const edge = map.project([boundsAround(scene.origin, Math.max(1, share * scene.reach)).east, scene.origin.lat]);
      gl.useProgram(tools.wave);
      gl.uniform2f(ring.screen, width, height);
      gl.uniform2f(ring.center, origin.x * pixels, origin.y * pixels);
      gl.uniform1f(ring.radius, (edge.x - origin.x) * pixels);
      gl.uniform1f(ring.line, WAVE_WIDTH * pixels);
      gl.uniform1f(ring.strength, 0.8 * (1 - share));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 2 * (WAVE_STEPS + 1));
    }

    // All the glows first, so none of them covers a light.
    gl.useProgram(tools.glows);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tools.picture.texture);
    gl.uniform2f(tools.whole.screen, width, height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.drawLights(gl, tools, scene, false, pixels, width, height);
  }
}

const lights = new WeakMap<Map, Lights>();

/** Every map has one, which stays while screens come and go. */
export function lightsOn(map: Map) {
  let layer = lights.get(map);
  if (!layer) lights.set(map, (layer = new Lights(map)));
  return layer;
}
