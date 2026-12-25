const TRIES = 3;
const PAUSE = 1500;

/** How a server says that too many requests came at once. San Francisco uses the first one. */
const TOO_MANY = [428, 429];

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
      if (response.ok) return response;
      const isTemporary = response.status >= 500 || TOO_MANY.includes(response.status);
      if (!isTemporary || attempt === TRIES) throw new Error(`${new URL(url).host} answered ${response.status}`);
    } catch (error) {
      // Only a failed connection is a TypeError. Anything else would fail again.
      if (!(error instanceof TypeError) || attempt === TRIES) throw error;
    }
    await pause(PAUSE * attempt);
  }
}
