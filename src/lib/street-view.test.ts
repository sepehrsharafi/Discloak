import { expect, it } from "vitest";
import { streetViewHref } from "./street-view";

it("opens Street View at the place", () => {
  expect(streetViewHref({ lat: 40.7484, lon: -73.9857 })).toBe(
    "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=40.7484%2C-73.9857",
  );
});
