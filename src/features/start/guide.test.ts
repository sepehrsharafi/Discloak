import { expect, it } from "vitest";
import { leadAway, walkTime } from "./guide";

const mouse = { x: 640, y: 430 };
/** The path the opening follows on its own, on a 1280 by 860 screen. */
const path = (seconds: number) => ({
  x: 1280 * (0.76 + 0.17 * Math.sin(seconds * 0.41)),
  y: 860 * (0.62 + 0.24 * Math.sin(seconds * 0.67 + 1)),
});

function speeds(startedAt: number) {
  const step = 1 / 60;
  const seconds = walkTime(mouse, path(startedAt));
  const points = Array.from({ length: 60 * 9 }, (_, frame) => leadAway(mouse, path(startedAt + frame * step), (frame * step) / seconds));
  return points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y) / step);
}

it("starts exactly where the mouse was left", () => {
  expect(leadAway(mouse, path(3), 0)).toEqual(mouse);
});

it("ends up on its own path", () => {
  expect(leadAway(mouse, path(20), 1.2)).toEqual(path(20));
});

it.each([0, 4, 8, 12, 16])("never jerks, wherever the path happens to be (%i s)", (startedAt) => {
  const speed = speeds(startedAt);
  expect(speed[0]).toBeLessThan(2);
  expect(Math.max(...speed)).toBeLessThan(420);
  // No frame is noticeably faster or slower than the one before.
  expect(Math.max(...speed.slice(1).map((value, index) => Math.abs(value - speed[index])))).toBeLessThan(8);
});
