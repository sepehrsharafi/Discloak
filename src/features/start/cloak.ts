import { animate } from "motion";
import { cloakFragment, fullscreenVertex, trailFragment } from "./cloak-shaders";
import { leadAway, type Point, walkTime } from "./guide";
import { heroArea } from "./hero-area";
import { heroPhotos } from "./hero-photos";

/** One world is this many CSS pixels wide at zoom 0, as in MapLibre. */
const WORLD = 512;
const TRAIL_SCALE = 1 / 6;
/** How long a mouse has to rest before the opening goes for a walk, in milliseconds. */
const IDLE_AFTER = 4000;
/** How long the opening takes to grow to its full size, in seconds. */
const GROW = 0.6;
/** The very first one takes its time, because it is what brings in the photo of today. */
const FIRST_GROW = 1.8;
/** How much of an old opening closes per second, and how much once the start screen is on its way out. */
const FADE = 0.3;
const FAST_FADE = 1.8;

const world = 2 ** heroArea.zoom;
const area = {
  x: heroArea.column / world,
  y: heroArea.row / world,
  width: heroArea.columns / world,
  height: heroArea.rows / world,
};

/** How long the cloak takes to open for good, in seconds. */
export const OPENING_TIME = 1.1;

export type CloakColors = { shade: [number, number, number]; tint: [number, number, number] };
export type Cloak = {
  wipeTo(point: Point): void;
  /** Settles once both photos are there, or will not come. */
  loaded: Promise<void>;
  /** Lets go of the mouse and closes the opening, so the city lies there in one calm color. */
  close(): void;
  /** Opens for good, from a point outwards, and lets the page behind through. */
  open(from: Point): Promise<void>;
  destroy(): void;
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;

function createProgram(gl: WebGL2RenderingContext, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, fullscreenVertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const [vertex, pixel] = gl.getAttachedShaders(program)!;
    throw new Error(`Cloak shader: ${gl.getShaderInfoLog(vertex)} ${gl.getShaderInfoLog(pixel)}`);
  }
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  return { program, uniform };
}

function createTexture(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

async function loadPhoto(gl: WebGL2RenderingContext, texture: WebGLTexture, url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const image = await createImageBitmap(await response.blob());
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  image.close();
}

/** Returns null where WebGL 2 is missing. The page then keeps its plain color. */
export function createCloak(container: HTMLElement, colors: CloakColors, still: boolean): Cloak | null {
  const canvas = document.createElement("canvas");
  canvas.className = "size-full";
  container.append(canvas);
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return null;

  const trail = createProgram(gl, trailFragment);
  const cloak = createProgram(gl, cloakFragment);
  const [then, now] = [createTexture(gl), createTexture(gl)];
  let trails = [createTexture(gl), createTexture(gl)];
  const buffer = gl.createFramebuffer();
  gl.bindVertexArray(gl.createVertexArray());

  let size = { width: 0, height: 0, ratio: 0 };
  let brush: { from: Point; to: Point } | null = null;
  let lastTouched = -Infinity;
  /** Set while the opening moves on its own: since when, and where the mouse left it. */
  let walk: { since: number; seconds: number; from: Point } | null = null;
  let grown = 0;
  let growTime = FIRST_GROW;
  /** How far the old photo has come out of the plain color. */
  let ready = 0;
  /** Whether there is a photo of today to uncover. */
  let hasNow = false;
  let closing = false;
  let gone = 0;
  let origin: Point = { x: 0, y: 0 };
  let clock = 0;
  let lastFrame = performance.now();
  let frame = 0;
  let destroyed = false;

  function resize() {
    const ratio = Math.min(devicePixelRatio, 2);
    const { clientWidth, clientHeight } = canvas;
    // Setting the size wipes the canvas, even to the size it already has.
    if (size.width === clientWidth && size.height === clientHeight && size.ratio === ratio) return;
    size = { width: clientWidth, height: clientHeight, ratio };
    canvas.width = size.width * ratio;
    canvas.height = size.height * ratio;
    for (const texture of trails) {
      gl!.bindTexture(gl!.TEXTURE_2D, texture);
      const [width, height] = [size.width, size.height].map((side) => Math.max(1, Math.round(side * TRAIL_SCALE)));
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, width, height, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
    }
    // Drawn again right away, or the page would flash through until the next frame.
    drawTrail(0);
    drawCloak();
  }

  /** A slow drift that never shows the edge of the photo. */
  function view() {
    const fit = Math.log2(Math.max(size.width / area.width, size.height / area.height) / WORLD);
    const zoom = fit + 0.42 + 0.05 * Math.cos(clock * 0.07);
    const scale = 1 / (WORLD * 2 ** zoom);
    const room = {
      x: (area.width - size.width * scale) / 2,
      y: (area.height - size.height * scale) / 2,
    };
    return {
      x: area.x + area.width / 2 + room.x * 0.8 * Math.sin(clock * 0.05),
      y: area.y + area.height / 2 + room.y * 0.8 * Math.cos(clock * 0.037),
      zoom,
      scale,
    };
  }

  /** With no one at the pointer, the opening wanders on its own. */
  function wander(): Point {
    return {
      x: size.width * (0.76 + 0.17 * Math.sin(clock * 0.41)),
      y: size.height * (0.62 + 0.24 * Math.sin(clock * 0.67 + 1)),
    };
  }

  function drawTrail(seconds: number) {
    const { program, uniform } = trail;
    gl!.useProgram(program);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, buffer);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, trails[1], 0);
    gl!.viewport(0, 0, Math.round(size.width * TRAIL_SCALE), Math.round(size.height * TRAIL_SCALE));
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.bindTexture(gl!.TEXTURE_2D, trails[0]);
    gl!.uniform1f(uniform("uFlip"), 0);
    gl!.uniform1i(uniform("uTrail"), 0);
    gl!.uniform2f(uniform("uSize"), size.width, size.height);
    // Never quite zero: a brush without a width counts as wiping everything.
    gl!.uniform1f(uniform("uBrush"), Math.max(1, Math.min(size.width, size.height) * 0.27 * easeOut(grown)));
    gl!.uniform1f(uniform("uFade"), seconds * (closing ? FAST_FADE : FADE));
    const stroke = (hasNow && brush) || { from: { x: -9999, y: -9999 }, to: { x: -9999, y: -9999 } };
    gl!.uniform4f(uniform("uStroke"), stroke.from.x, stroke.from.y, stroke.to.x, stroke.to.y);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    trails = [trails[1], trails[0]];
  }

  function drawCloak() {
    const { program, uniform } = cloak;
    const { x, y, scale } = view();
    gl!.useProgram(program);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    [trails[0], then, now].forEach((texture, unit) => {
      gl!.activeTexture(gl!.TEXTURE0 + unit);
      gl!.bindTexture(gl!.TEXTURE_2D, texture);
    });
    gl!.uniform1f(uniform("uFlip"), 1);
    gl!.uniform1i(uniform("uTrail"), 0);
    gl!.uniform1i(uniform("uThen"), 1);
    gl!.uniform1i(uniform("uNow"), 2);
    gl!.uniform2f(uniform("uSize"), size.width, size.height);
    gl!.uniform4f(
      uniform("uPhoto"),
      (x - area.x) / area.width,
      (y - area.y) / area.height,
      scale / area.width,
      scale / area.height,
    );
    gl!.uniform3f(uniform("uShade"), ...colors.shade);
    gl!.uniform3f(uniform("uTint"), ...colors.tint);
    gl!.uniform2f(uniform("uOrigin"), origin.x, origin.y);
    gl!.uniform1f(uniform("uGone"), gone);
    gl!.uniform1f(uniform("uReady"), ready);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  function render(time: number) {
    frame = requestAnimationFrame(render);
    // The first frame can carry a time from before the cloak was made.
    const seconds = Math.min(Math.max(0, time - lastFrame) / 1000, 0.05);
    lastFrame = time;
    if (!still) clock += seconds;
    const resting = time - lastTouched > IDLE_AFTER;
    if (closing) {
      brush = null;
    } else if (hasNow && resting && !(still && brush)) {
      const path = wander();
      // Nobody has touched the page yet: start on the path itself.
      const from = brush?.to ?? path;
      walk ??= { since: time, seconds: walkTime(from, path), from };
      const to = leadAway(walk.from, path, (time - walk.since) / 1000 / walk.seconds);
      brush = { from: brush?.to ?? to, to };
    }
    grown = Math.min(1, grown + (brush && hasNow ? seconds / growTime : 0));
    drawTrail(seconds);
    if (brush) brush = { from: brush.to, to: brush.to };
    drawCloak();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  /** One after the other: the old photo fills the screen, the one of today only a part of it. */
  async function loadPhotos(gl: WebGL2RenderingContext) {
    const photos = heroPhotos();
    await loadPhoto(gl, then, photos.then);
    if (destroyed) return;
    animate(0, 1, { duration: still ? 0 : 1.2, ease: "easeOut", onUpdate: (value) => (ready = value) });
    await loadPhoto(gl, now, photos.now);
    // From here on the opening can grow, wherever the mouse is by now.
    hasNow = true;
  }
  // Without its photos the page keeps its plain color, and everything on it still works.
  const loaded = loadPhotos(gl).catch((error) => {
    if (!destroyed) console.error(error);
  });
  frame = requestAnimationFrame(render);

  return {
    loaded,
    wipeTo(point) {
      lastTouched = performance.now();
      if (walk || !brush) {
        // Not the first one any more, once that has begun.
        if (grown > 0) growTime = GROW;
        // The mouse is back, somewhere else: open up there, and let the old opening close by itself.
        walk = null;
        grown = 0;
        brush = { from: point, to: point };
      } else {
        brush = { from: brush.from, to: point };
      }
    },
    close() {
      closing = true;
    },
    async open(from) {
      origin = from;
      // As far as the farthest corner.
      const reach = Math.hypot(Math.max(from.x, size.width - from.x), Math.max(from.y, size.height - from.y)) + 40;
      await animate(1, reach, { duration: still ? 0 : OPENING_TIME, ease: [0.6, 0, 0.3, 1], onUpdate: (value) => (gone = value) });
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
