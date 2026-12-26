import { describe, expect, test, vi } from "vitest";
import { cityLookup, FROM_DATABASE, readAddress, readLocation, readLot } from "./lookup";

vi.mock("@/cities/server", () => ({ getCitySource: (id: string) => (id === "new-york" ? {} : undefined) }));

const params = (query: string) => new URLSearchParams(query);

test("only plain lot ids are read", () => {
  expect(readLot(params("lot=3001747501"))).toBe("3001747501");
  expect(readLot(params("lot=75104000AB0012"))).toBe("75104000AB0012");
  for (const query of ["", "lot=", "lot=1 or 1=1", "lot=1'--", `lot=${"1".repeat(61)}`]) {
    expect(readLot(params(query))).toBeNull();
  }
});

test("addresses are trimmed and limited in length", () => {
  expect(readAddress(params("address=+376 Schermerhorn Street+"))).toBe("376 Schermerhorn Street");
  expect(readAddress(params("address=+"))).toBeNull();
  expect(readAddress(params(`address=${"a".repeat(121)}`))).toBeNull();
});

test("locations need two real coordinates", () => {
  expect(readLocation(params("lat=40.686172&lon=-73.978456"))).toEqual({ lat: 40.686172, lon: -73.978456 });
  for (const query of ["", "lat=40.6", "lat=&lon=", "lat=x&lon=1", "lat=Infinity&lon=1", "lat=91&lon=1"]) {
    expect(readLocation(params(query))).toBeNull();
  }
});

describe("answers", () => {
  const ask = (city: string, query: string, answer: () => Promise<unknown>) =>
    cityLookup(readLot, answer)(new Request(`http://localhost/api/${city}/owner?${query}`), {
      params: Promise.resolve({ city }),
    });

  test("a record that does not exist is an answer, not an error", async () => {
    const response = await ask("new-york", "lot=3001747501", async () => null);
    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
  });

  test("what the database knows may be kept for a while, but no error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const kept = async (answer: () => Promise<unknown>) => {
      const request = new Request("http://localhost/api/new-york/nearby?lot=1");
      const response = await cityLookup(readLot, answer, FROM_DATABASE)(request, { params: Promise.resolve({ city: "new-york" }) });
      return response.headers.get("Cache-Control");
    };
    expect(await kept(async () => [])).toContain("s-maxage=3600");
    expect(await kept(() => Promise.reject(new Error("asleep")))).toBeNull();
  });

  test("bad input, unknown cities and silent sources each have their own status", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const silent = async () => {
      throw new Error("timeout");
    };
    expect((await ask("new-york", "lot=", silent)).status).toBe(400);
    expect((await ask("atlantis", "lot=3001747501", silent)).status).toBe(404);
    expect((await ask("new-york", "lot=3001747501", silent)).status).toBe(502);
  });
});
