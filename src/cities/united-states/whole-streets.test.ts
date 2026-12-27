import { afterEach, expect, it, vi } from "vitest";
import type { StoredProject } from "../types";
import { addressLayers } from "./address-layers";
import { withWholeStreet, withWholeStreets } from "./whole-streets";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const project: StoredProject = {
  id: "GC26-1", kind: "new_building", stage: "approved_to_build", address: "762 Amherst East", district: "Buffalo", lat: 42.93, lon: -78.82,
};

it("borrows the street from the houses next door", () => {
  const listed = [
    { number: "760", street: "E Amherst St", lat: 42.9301, lon: -78.8201 },
    { number: "760", street: "Amherston Dr", lat: 42.93, lon: -78.82 },
  ];
  expect(withWholeStreet(project, listed).address).toBe("762 East Amherst Street");
});

it("leaves the address alone when the only match is across town", () => {
  expect(withWholeStreet(project, [{ number: "1", street: "E Amherst St", lat: 42.85, lon: -78.82 }]).address).toBe("762 Amherst East");
});

it("waits and asks again when the address server turns it down", async () => {
  vi.useFakeTimers();
  const features = [{ attributes: { AddressNumber: 760, PreDirectional: "E", StreetName: "Amherst", PostType: "St" }, geometry: { x: -78.8201, y: 42.9301 } }];
  const busy = () => Response.json({ error: { message: "Too many requests" } });
  const fetch = vi.fn(async () => Response.json({ features })).mockImplementationOnce(async () => busy()).mockImplementationOnce(async () => busy());
  vi.stubGlobal("fetch", fetch);
  const [answer] = await Promise.all([withWholeStreets(addressLayers.buffalo, [project]), vi.advanceTimersByTimeAsync(5_000)]);
  expect(answer[0].address).toBe("762 East Amherst Street");
  expect(fetch).toHaveBeenCalledTimes(3);
});
