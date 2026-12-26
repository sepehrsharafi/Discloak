import { beforeEach, expect, it, vi } from "vitest";
import { query, transaction } from ".";

const asked: string[] = [];
const release = vi.fn();
/** What the database answers next. Afterwards everything works. */
let failures: Error[] = [];
const answer = async (sql: string) => {
  asked.push(sql);
  const failure = sql === "insert" || sql === "select" ? failures.shift() : undefined;
  if (failure) throw failure;
  return { rows: [{ sql }] };
};

vi.mock("@neondatabase/serverless", () => ({
  neonConfig: {},
  Pool: class {
    on() {}
    query = answer;
    connect = async () => ({ query: answer, release });
  },
}));

beforeEach(() => {
  vi.stubEnv("DATABASE_URL", "postgres://test");
  asked.length = 0;
  failures = [];
  release.mockClear();
});

const save = () => transaction(async (write) => void (await write("insert")));

it("saves again from the start when the connection drops", async () => {
  failures = [new Error("Connection terminated unexpectedly")];
  await save();
  expect(asked).toEqual(["begin", "insert", "rollback", "begin", "insert", "commit"]);
  expect(release.mock.calls).toEqual([[true], []]);
});

it("does not repeat what would fail again", async () => {
  failures = [new Error("duplicate key")];
  await expect(save()).rejects.toThrow("duplicate key");
  expect(asked).toEqual(["begin", "insert", "rollback"]);
  expect(release).toHaveBeenCalledWith(false);
});

it("asks a sleeping database twice, but not three times", async () => {
  failures = [new Error("timeout exceeded when trying to connect")];
  expect(await query("select")).toEqual([{ sql: "select" }]);
  failures = [new Error("fetch failed"), new Error("fetch failed")];
  await expect(query("select")).rejects.toThrow("fetch failed");
});
