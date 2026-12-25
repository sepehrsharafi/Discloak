import sharp from "sharp";

const WIDTH = 780;
const HEIGHT = 520;
/** Wide enough for a whole front from across the street. */
export const FIELD_OF_VIEW = 82;
/** Looking up a little, since cameras ride at street level. */
const TILT = 13;
/** Enlarged first, so the cut picks from smooth pixels. */
const SOURCE_WIDTH = 4096;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Cuts a normal, straight photo out of a 360 degree one, looking in one direction. */
export async function cutView(panorama: Buffer, yaw: number) {
  const { data, info } = await sharp(panorama)
    .resize({ width: SOURCE_WIDTH })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const depth = WIDTH / 2 / Math.tan(radians(FIELD_OF_VIEW) / 2);
  const [cos, sin] = [Math.cos(radians(TILT)), Math.sin(radians(TILT))];
  const view = Buffer.alloc(WIDTH * HEIGHT * 3);
  let target = 0;
  for (let row = 0; row < HEIGHT; row++) {
    const up = HEIGHT / 2 - row;
    const tiltedUp = up * cos + depth * sin;
    const tiltedDepth = depth * cos - up * sin;
    for (let column = 0; column < WIDTH; column++) {
      const right = column - WIDTH / 2;
      const longitude = Math.atan2(right, tiltedDepth) + radians(yaw);
      const latitude = Math.atan2(tiltedUp, Math.hypot(right, tiltedDepth));
      const turn = longitude / (2 * Math.PI) + 0.5;
      const x = Math.floor((turn - Math.floor(turn)) * info.width) % info.width;
      const y = Math.min(info.height - 1, Math.floor((0.5 - latitude / Math.PI) * info.height));
      data.copy(view, target, (y * info.width + x) * 3, (y * info.width + x) * 3 + 3);
      target += 3;
    }
  }
  return sharp(view, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } }).jpeg({ quality: 78 }).toBuffer();
}

/** Leaves are more green than anything else. A sky is blue, or bright without any warmth, or white where the sun is. */
const isLeaf = (r: number, g: number, b: number) => g > r && g > b * 1.2;
const isSky = (r: number, g: number, b: number) =>
  Math.min(r, g, b) > 225 || (b > 110 && b > r * 1.25 && b >= g) || (r > 170 && b >= r && b >= g);

/** How much of some directions shows a wall, from 0 to 1. The rest is sky, glare, or leaves. */
export async function wallShare(panorama: Buffer, directions: { yaw: number; up: number }[]) {
  const { data, info } = await sharp(panorama).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const walls = directions.filter(({ yaw, up }) => {
    const x = Math.floor((((yaw / 360 + 0.5) % 1) + 1) % 1 * info.width);
    const y = Math.min(info.height - 1, Math.floor((0.5 - up / 180) * info.height));
    const at = (y * info.width + x) * 3;
    const [r, g, b] = [data[at], data[at + 1], data[at + 2]];
    return !isLeaf(r, g, b) && !isSky(r, g, b);
  });
  return directions.length > 0 ? walls.length / directions.length : 0;
}
