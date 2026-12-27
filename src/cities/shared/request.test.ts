import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, test } from "vitest";
import { request } from "./request";

let stop = () => {};
afterEach(() => stop());

/** A server that breaks off its first answers halfway. */
async function serve(broken: number) {
  let asked = 0;
  const server = createServer((_, response) => {
    asked++;
    response.writeHead(200, { "Content-Type": "application/json", "Content-Length": "7" });
    if (asked > broken) return response.end("[1,2,3]");
    response.write("[1,", () => setTimeout(() => response.destroy(), 20));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  stop = () => {
    server.closeAllConnections();
    server.close();
  };
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, asked: () => asked };
}

test("a download that breaks off halfway is asked for again", async () => {
  const { url, asked } = await serve(1);
  const response = await request(url, { timeout: 5_000 });
  expect(await response.json()).toEqual([1, 2, 3]);
  expect(response.headers.get("content-type")).toBe("application/json");
  expect(asked()).toBe(2);
});
