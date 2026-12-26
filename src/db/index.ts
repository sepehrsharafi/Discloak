import { neonConfig, Pool } from "@neondatabase/serverless";

// Over HTTPS, because many networks block the usual port of a database.
neonConfig.poolQueryViaFetch = true;

type Rows = <Row>(sql: string, values?: unknown[]) => Promise<Row[]>;

/** Few per server. Many small servers share one database. Whoever saves more at once than this may be turned away. */
export const CONNECTIONS = 5;

let pool: Pool | undefined;

export const hasDatabase = () => Boolean(process.env.DATABASE_URL);

function open() {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing, see .env.example");
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: CONNECTIONS,
    idleTimeoutMillis: 10_000,
    // The database sleeps when nobody visits, and needs a moment to wake up.
    connectionTimeoutMillis: 15_000,
  });
  // An idle connection that drops is replaced by the next question.
  pool.on("error", (error: Error) => console.error(error));
  return pool;
}

/** The connection was lost before an answer came. A database that wakes up or moves does that. */
const isDropped = (error: unknown) =>
  /ECONNRESET|EPIPE|fetch failed|Connection terminated|57P01|trying to connect/.test(`${(error as { code?: string }).code} ${error}`);

const onceMore = <Answer>(ask: () => Promise<Answer>) =>
  ask().catch((error) => {
    if (isDropped(error)) return ask();
    throw error;
  });

export const query: Rows = <Row>(sql: string, values?: unknown[]) =>
  onceMore(async () => (await open().query(sql, values)).rows as Row[]);

/** Everything or nothing, so visitors never see half a city. When the connection drops, it starts over. */
export const transaction = (work: (query: Rows) => Promise<void>) =>
  onceMore(async () => {
    const client = await open().connect();
    try {
      await client.query("begin");
      await work(async <Row>(sql: string, values?: unknown[]) => (await client.query(sql, values)).rows as Row[]);
      await client.query("commit");
      client.release();
    } catch (error) {
      await client.query("rollback").catch(() => {});
      // A broken connection is thrown away, so that nobody gets it again.
      client.release(isDropped(error));
      throw error;
    }
  });

/** For scripts, which would otherwise wait for idle connections. */
export async function close() {
  await pool?.end();
  pool = undefined;
}
