import { expect, it } from "vitest";
import { tileAddress, tileAt } from "./tiles";

it("fills in plain tile addresses, whatever their order", () => {
  expect(tileAt("/{z}/{y}/{x}", 17, { lat: 40.686172, lon: -73.978456 })).toBe("/17/49293/38601");
});

it("gives WMS services the corners of the tile", () => {
  expect(tileAddress("{bbox-epsg-3857}", 0, 0, 0)).toBe(
    "-20037508.342789244,-20037508.342789244,20037508.342789244,20037508.342789244",
  );
});
