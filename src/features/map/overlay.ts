import type { CustomLayerInterface, Map } from "maplibre-gl";

/** One triangle that covers the whole screen. */
export const WHOLE_SCREEN = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

export function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

type Overlay<Tools> = {
  id: string;
  /** The layer it lies under. Without one it lies on top. */
  below?: string;
  create: (gl: WebGL2RenderingContext) => Tools;
  /** Draws whatever `draw` needs into pictures of its own, before anything of the map is there. */
  prepare?: Draw<Tools>;
  draw: Draw<Tools>;
};

/** `pixels` is how many of them the graphics card draws for one on the page. */
type Draw<Tools> = (gl: WebGL2RenderingContext, tools: Tools, pixels: number) => void;

/**
 * Something of our own that the graphics card draws together with the map, so
 * the two never drift apart. As map data it would go through a worker each time
 * it changes, and arrive a few frames late. Returns a way to have it drawn again.
 */
export function addOverlay<Tools>(map: Map, { id, below, create, prepare, draw }: Overlay<Tools>) {
  let tools: Tools | undefined;
  // Asking the page for its size in every frame would have it measure everything anew each time.
  const measure = () => map.getCanvas().width / map.getContainer().clientWidth;
  let pixels = measure();
  map.on("resize", () => {
    pixels = measure();
  });
  const layer: CustomLayerInterface = {
    id,
    type: "custom",
    onAdd: (_, gl) => {
      tools = create(gl);
    },
    onRemove: () => {
      tools = undefined;
    },
    prerender: prepare && ((gl) => tools && prepare(gl, tools, pixels)),
    render: (gl) => tools && draw(gl, tools, pixels),
  };
  const add = () => {
    if (map.getLayer(id)) map.removeLayer(id);
    map.addLayer(layer, below);
  };
  add();
  // When the browser takes the graphics card away, the map comes back without this layer.
  map.on("webglcontextlost", () => {
    tools = undefined;
    map.once("style.load", add);
  });
  return () => {
    // The map itself may be gone by now.
    if (map.style) map.triggerRepaint();
  };
}
