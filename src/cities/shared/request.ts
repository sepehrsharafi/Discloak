const TRIES = 3;
const PAUSE = 1_500;

/** How a server says that too many requests came at once. San Francisco uses the first one. */
const TOO_MANY = [428, 429];
/** Milliseconds. Whoever types an address is gone by then. A download at night has the time to ask again. */
const LONG = 60_000;

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Asks a city's server, and again when the connection drops or the server stumbles. */
export async function request(url: string, { timeout, ...init }: Omit<RequestInit, "signal"> & { timeout: number }) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        headers: { "User-Agent": "city-data-sync/1.0", ...init.headers },
        signal: AbortSignal.timeout(timeout),
      });
      // Read to the end in here, because a long download can also break off halfway.
      if (response.ok) return new Response(await response.arrayBuffer(), response);
      const isTemporary = response.status >= 500 || TOO_MANY.includes(response.status);
      if (!isTemporary || attempt === TRIES) throw new Error(`${new URL(url).host} answered ${response.status}`);
    } catch (error) {
      // A failed connection is a TypeError. Most of the rest would fail again.
      const isTooLate = (error as Error).name === "TimeoutError" && timeout >= LONG;
      if (!(error instanceof TypeError || isTooLate) || attempt === TRIES) throw error;
    }
    await pause(PAUSE * attempt);
  }
}

/** For downloads at night, when a server that stumbles once, however that shows, should not cost a whole city. */
export async function patiently<Answer>(ask: () => Promise<Answer>, tries = TRIES, wait = 3_000): Promise<Answer> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await ask();
    } catch (error) {
      if (attempt === tries) throw error;
      await pause(wait * attempt);
    }
  }
}
