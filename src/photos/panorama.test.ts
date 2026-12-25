import sharp from "sharp";
import { expect, it } from "vitest";
import { wallShare } from "./panorama";

const plain = (r: number, g: number, b: number) =>
  sharp({ create: { width: 40, height: 20, channels: 3, background: { r, g, b } } }).png().toBuffer();
const straightAhead = [{ yaw: 0, up: 10 }, { yaw: 350, up: 20 }];

it.each([
  ["a sandstone front", 190, 175, 150, 1],
  ["a white front in the shade", 160, 160, 158, 1],
  ["a blue sky", 90, 140, 220, 0],
  ["a gray sky", 190, 195, 200, 0],
  ["glare", 255, 255, 250, 0],
  ["leaves", 60, 85, 40, 0],
])("%s", async (_, r, g, b, share) => {
  expect(await wallShare(await plain(r, g, b), straightAhead)).toBe(share);
});

it("reads the picture in the direction that was asked for", async () => {
  const wall = await sharp({ create: { width: 20, height: 20, channels: 3, background: "#aa9988" } }).png().toBuffer();
  const half = await sharp({ create: { width: 40, height: 20, channels: 3, background: "#5a8cdc" } })
    .composite([{ input: wall, left: 20, top: 0 }])
    .png()
    .toBuffer();
  // The middle of the picture is where the camera was facing.
  expect(await wallShare(half, [{ yaw: 90, up: 0 }])).toBe(1);
  expect(await wallShare(half, [{ yaw: -90, up: 0 }, { yaw: 270, up: 0 }])).toBe(0);
});
