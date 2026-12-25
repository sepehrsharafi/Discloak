import { animate } from "motion";
import { cloakFragment, fullscreenVertex } from "./cloak-shaders";
import type { Point } from "./guide";
import { PHOTO, SITE_SPOT, TALL_SHARE, TALL_START } from "./hero-area";
import { photosOf } from "./hero-photos";
import type { Story } from "./stories";

/** The width of the photos divided by their height. */
const PHOTO_SHAPE = PHOTO.width / PHOTO.height;
/** How wide the photos are at least, in CSS pixels. Any smaller, and a building site would be hard to see. */
const SMALLEST_PHOTO = 1700;
/** How long the slats take to open, to close again and to light the lot, in seconds. */
const OPENING = 2.1;
const CLOSING = 0.9;
const LIGHTING = 0.9;
/** How long daylight takes to come back, in seconds. */
const DAYBREAK = 0.5;
/** How long the city of 1924 stays before it opens, in milliseconds. After the first time, a glimpse is enough. */
const PAST_STAYS = { first: 900, later: 150 };
/** After this share of the opening the site is in view, and the story can begin. */
const IN_VIEW = 0.5;
/** Fine enough for a sharp outline of the lot. How many pixels the whole photo would be wide. */
const LOT_WIDTH = 2560;
/** The next photos wait this long for everything to rest, a moment at a time, in milliseconds. */
const REST = { moment: 100, longest: 1500 };
/** How long the cloak takes to open for good, in seconds. */
export const OPENING_TIME = 1.1;

export type CloakColors = { shade: [number, number, number]; tint: [number, number, number] };
export type CloakOptions = {
  colors: CloakColors;
  /** Whether to leave out all movement. */
  still: boolean;
  /** Called with where the site is on the screen, whenever that changes. */
  onPlace: (site: Point) => void;
  /** Called when the browser took the graphics card away and now gives it back. Everything is gone then, and needs a new cloak. */
  onLost: () => void;
};
export type Cloak = {
  /** Keeps the city calm behind the white words, and the site clear of them. */
  setWords(name: DOMRect, headline: DOMRect): void;
  /** Closes the slats, which show the place of a story in 1924, and opens them on today. Settles once the site is in view. */
  show(story: Story): Promise<void>;
  /** Lights the lot, for its owner, and dims everything around it. The next story brings the daylight back. */
  light(): void;
  /** Stops everything exactly where it is, until it goes on from there. */
  pause(): void;
  resume(): void;
  /** Loads the photos of the story that comes next. */
  prepare(story: Story): void;
  /** Closes the slats, so the city lies there in one calm color. */
  close(): void;
  /** Opens for good, from a point outwards, and lets the page behind through. */
  open(from: Point): Promise<void>;
  destroy(): void;
};

function createProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, fullscreenVertex],
    [gl.FRAGMENT_SHADER, cloakFragment],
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
  return program;
}

function createTexture(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

function textureOf(gl: WebGL2RenderingContext, image: ImageBitmap | OffscreenCanvas, isPhoto = true) {
  const texture = createTexture(gl);
  // The lot is only there or not, which takes a quarter of the memory.
  if (isPhoto) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}

async function loadPhoto(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return createImageBitmap(await response.blob());
}

/** Which share of the width of a photo there is, and where it starts. */
type Crop = [start: number, share: number];
const cropOf = (story: Story): Crop => (photosOf(story).tall ? [TALL_START, TALL_SHARE] : [0, 1]);

function drawLot(rings: number[][][], [start, share]: Crop) {
  const [width, height] = [LOT_WIDTH, LOT_WIDTH / PHOTO_SHAPE];
  const canvas = new OffscreenCanvas(Math.round(width * share), height);
  const paper = canvas.getContext("2d")!;
  paper.fillRect(0, 0, width, height);
  paper.fillStyle = "#fff";
  paper.beginPath();
  for (const ring of rings) {
    ring.forEach(([x, y]) => paper.lineTo(((x - start) / share) * canvas.width, y * height));
    paper.closePath();
  }
  paper.fill("evenodd");
  return canvas;
}

/** Returns null where WebGL 2 is missing. The page then keeps its plain color. */
export function createCloak(container: HTMLElement, { colors, still, onPlace, onLost }: CloakOptions): Cloak | null {
  const canvas = document.createElement("canvas");
  canvas.className = "size-full";
  container.append(canvas);
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return null;
  const listening = new AbortController();
  // Without this, the browser would never give it back.
  canvas.addEventListener("webglcontextlost", (event) => event.preventDefault(), { signal: listening.signal });
  canvas.addEventListener("webglcontextrestored", onLost, { signal: listening.signal });

  const program = createProgram(gl);
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  function uniform(name: string) {
    if (!uniforms.has(name)) uniforms.set(name, gl!.getUniformLocation(program, name));
    return uniforms.get(name)!;
  }
  const textures = { then: createTexture(gl), now: createTexture(gl), lot: createTexture(gl) };

  let size = { width: 1, height: 1, ratio: 1 };
  let words = { nameBottom: 0, headlineTop: 0, headlineRight: 0 };
  /** Everything that moves. Nothing is drawn while all of it rests. */
  const state = { ready: 0, opening: 0, light: 0, dim: 1, gone: 0, clock: 0 };
  /** The old photo changes first. */
  const crops: Record<"then" | "now", Crop> = { then: [0, 1], now: [0, 1] };
  let origin: Point = { x: 0, y: 0 };
  let frame = 0;
  let destroyed = false;

  type Moving = keyof typeof state;
  const running = new Map<Moving, ReturnType<typeof animate>>();
  let paused = false;
  function move(what: Moving, to: number, seconds: number, ease: "linear" | "easeOut" | [number, number, number, number]) {
    running.get(what)?.stop();
    const animation = animate(state[what], to, {
      duration: still ? 0 : seconds,
      ease,
      onUpdate: (value) => {
        state[what] = value;
        // The clock only counts, and nobody sees it.
        if (what !== "clock") redraw();
      },
    });
    running.set(what, animation);
    // One that is over would start again when everything goes on.
    animation.then(() => running.get(what) === animation && running.delete(what));
    if (paused) animation.pause();
    return animation;
  }

  const isAcross = () => size.width >= 700 && size.width > size.height * 1.1;

  /** Where the site is on the screen, clear of the words and with room for its label above it. */
  function sitePoint(): Point {
    const { width, height } = size;
    if (isAcross()) return { x: (Math.min(words.headlineRight, width * 0.55) + width) / 2, y: height * (height < 700 ? 0.65 : 0.56) };
    const room = words.headlineTop - words.nameBottom;
    return { x: width / 2, y: words.nameBottom + room * (height < 700 ? 0.95 : 0.68) };
  }

  const isCropped = () => crops.then[1] < 1 || crops.now[1] < 1;

  /** Just large enough that the photos fill the screen with the site in its place. */
  function view(): [number, number, number, number] {
    const { x, y } = sitePoint();
    const width = Math.max(
      SMALLEST_PHOTO * (isAcross() ? 1 : 0.8),
      x / SITE_SPOT.x,
      (size.width - x) / (1 - SITE_SPOT.x),
      (y / SITE_SPOT.y) * PHOTO_SHAPE,
      ((size.height - y) / (1 - SITE_SPOT.y)) * PHOTO_SHAPE,
      // On a phone there is only the middle of the photos.
      isCropped() ? Math.max(x, size.width - x) / (TALL_SHARE / 2) : 0,
    );
    const height = width / PHOTO_SHAPE;
    return [SITE_SPOT.x - x / width, SITE_SPOT.y - y / height, 1 / width, 1 / height];
  }

  function draw() {
    frame = 0;
    if (destroyed) return;
    const across = isAcross();
    gl!.viewport(0, 0, canvas.width, canvas.height);
    [textures.then, textures.now, textures.lot].forEach((texture, unit) => {
      gl!.activeTexture(gl!.TEXTURE0 + unit);
      gl!.bindTexture(gl!.TEXTURE_2D, texture);
    });
    gl!.uniform1i(uniform("uThen"), 0);
    gl!.uniform1i(uniform("uNow"), 1);
    gl!.uniform1i(uniform("uLot"), 2);
    gl!.uniform2f(uniform("uSize"), size.width, size.height);
    gl!.uniform1f(uniform("uRatio"), size.ratio);
    gl!.uniform4f(uniform("uView"), ...view());
    gl!.uniform2f(uniform("uThenCrop"), crops.then[0], crops.then[1]);
    gl!.uniform2f(uniform("uNowCrop"), crops.now[0], crops.now[1]);
    gl!.uniform2f(uniform("uLotCrop"), crops.now[0], crops.now[1]);
    gl!.uniform3f(uniform("uShade"), ...colors.shade);
    gl!.uniform3f(uniform("uTint"), ...colors.tint);
    gl!.uniform1f(uniform("uWords"), across ? words.headlineRight : size.height - words.headlineTop);
    gl!.uniform1f(uniform("uName"), words.nameBottom);
    gl!.uniform1i(uniform("uAcross"), Number(across));
    gl!.uniform1f(uniform("uSlat"), across ? size.width / 48 : size.height / 48);
    gl!.uniform1f(uniform("uSite"), across ? sitePoint().x : sitePoint().y);
    gl!.uniform1f(uniform("uOpening"), state.opening);
    gl!.uniform1f(uniform("uLight"), state.light);
    gl!.uniform1f(uniform("uDim"), state.dim);
    gl!.uniform1f(uniform("uReady"), state.ready);
    gl!.uniform1f(uniform("uOrigin"), across ? origin.x : origin.y);
    gl!.uniform1f(uniform("uGone"), state.gone);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  function redraw() {
    frame ||= requestAnimationFrame(draw);
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio, 2);
    const { clientWidth: width, clientHeight: height } = canvas;
    // Setting the size wipes the canvas, even to the size it already has.
    if (size.width === width && size.height === height && size.ratio === ratio) return;
    size = { width, height, ratio };
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    // Drawn again right away, or the page would flash through until the next frame.
    draw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  let closing = false;
  /** Counts the stories, so a slow photo never replaces a newer one. */
  let shown = 0;
  type Loading = Promise<WebGLTexture>;
  /** What the next story needs, on its way. */
  let ahead = new Map<string, Loading>();

  /** Handing a photo to the graphics card takes long enough to be seen while something moves. */
  async function rest() {
    const isMoving = () => [...running.keys()].some((what) => what !== "clock");
    for (let waited = 0; isMoving() && waited < REST.longest; waited += REST.moment) {
      await new Promise((resolve) => setTimeout(resolve, REST.moment));
    }
  }
  async function loadTexture(url: string, whenAtRest = false) {
    const photo = await loadPhoto(url);
    if (whenAtRest) await rest();
    const texture = textureOf(gl!, photo);
    photo.close();
    return texture;
  }
  async function lotTexture(story: Story, whenAtRest = false) {
    if (whenAtRest) await rest();
    return textureOf(gl!, drawLot(story.lot, cropOf(story)), false);
  }
  function take(name: string, load: () => Loading) {
    const texture = ahead.get(name) ?? load();
    ahead.delete(name);
    return texture;
  }
  const lotOf = (story: Story) => `${story.photos} ${cropOf(story)}`;
  const discard = (texture: Loading) => void texture.then((unused) => gl.deleteTexture(unused), () => {});

  function replace(which: keyof typeof textures, texture: WebGLTexture) {
    gl!.deleteTexture(textures[which]);
    textures[which] = texture;
  }
  /** Waits like everything else moves, so a pause stops this too. */
  function wait(milliseconds: number) {
    state.clock = 0;
    return move("clock", 1, milliseconds / 1000, "linear");
  }

  return {
    setWords(name, headline) {
      words = { nameBottom: name.bottom, headlineTop: headline.top, headlineRight: headline.right };
      onPlace(sitePoint());
      redraw();
    },
    async show(story) {
      // A new city shows itself, even while its stories stand still.
      paused = false;
      const turn = ++shown;
      const outdated = () => destroyed || closing || turn !== shown;
      const photos = photosOf(story);
      const crop = cropOf(story);
      if (state.light > 0) move("dim", 0, DAYBREAK, "easeOut");
      const [today, site] = [take(photos.now, () => loadTexture(photos.now)), take(lotOf(story), () => lotTexture(story))];
      // Whoever waits for them below hears about it. Until then, they are not lost.
      for (const texture of [today, site]) texture.catch(() => {});
      const leave = () => [today, site].forEach(discard);
      const past = await take(photos.then, () => loadTexture(photos.then));
      if (outdated()) {
        gl.deleteTexture(past);
        return leave();
      }
      // Nobody sees the slats while they are open, so they can change.
      replace("then", past);
      crops.then = crop;
      if (state.ready < 1) move("ready", 1, 0.8, "easeOut");
      if (state.opening > 0) await move("opening", 0, CLOSING, [0.5, 0, 0.3, 1]);
      const [photo, lot] = await Promise.all([today, site, wait(turn === 1 ? PAST_STAYS.first : PAST_STAYS.later)]);
      if (outdated()) return leave();
      replace("now", photo);
      replace("lot", lot);
      crops.now = crop;
      running.get("light")?.stop();
      running.get("dim")?.stop();
      state.light = 0;
      state.dim = 1;
      move("opening", 1, OPENING, [0.4, 0, 0.2, 1]);
      await wait(OPENING * IN_VIEW * 1000);
    },
    pause() {
      paused = true;
      running.forEach((animation) => animation.pause());
    },
    resume() {
      paused = false;
      running.forEach((animation) => animation.play());
    },
    prepare(story) {
      const { then: past, now: today } = photosOf(story);
      // Whatever was meant to come next before does not any more.
      const wanted = new Map([past, today].map((url) => [url, () => loadTexture(url, true)] as const));
      wanted.set(lotOf(story), () => lotTexture(story, true));
      const before = ahead;
      ahead = new Map([...wanted].map(([name, load]) => [name, before.get(name) ?? load()]));
      before.forEach((texture, name) => !ahead.has(name) && discard(texture));
      // Whoever takes one hears about it. Until then, it is not lost.
      ahead.forEach((texture) => texture.catch(() => {}));
    },
    light() {
      move("light", 1, LIGHTING, [0.2, 0.5, 0.2, 1]);
    },
    close() {
      closing = true;
      paused = false;
      move("opening", 0, 0.7, [0.5, 0, 0.3, 1]);
    },
    async open(from) {
      origin = from;
      const [at, end] = isAcross() ? [from.x, size.width] : [from.y, size.height];
      // As far as the farthest edge, and until the last slat is gone as well.
      const reach = Math.max(at, end - at) + end * 0.25;
      await move("gone", reach, OPENING_TIME, [0.6, 0, 0.3, 1]);
    },
    destroy() {
      destroyed = true;
      listening.abort();
      cancelAnimationFrame(frame);
      running.forEach((animation) => animation.stop());
      observer.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
