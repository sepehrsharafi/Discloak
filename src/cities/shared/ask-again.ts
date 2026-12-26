/** What a search waits for one request. */
export const SEARCH_TIMEOUT = 6_000;

const PATIENCE = 1_200;

const pause = (milliseconds: number) => new Promise<undefined>((resolve) => setTimeout(resolve, milliseconds));

/**
 * City portals leave a request hanging now and then, while the next one is
 * quick. So a slow or failed request is sent once more, or to another source
 * if there is one, and whichever answers first counts. When both fail, it throws.
 */
export async function askAgain<Answer>(ask: () => Promise<Answer>, other = ask, patience = PATIENCE): Promise<Answer> {
  const first = ask();
  const isAnswered = await Promise.race([first.then(() => true, () => false), pause(patience)]);
  return isAnswered ? first : Promise.any([first, other()]).catch(() => first);
}

/**
 * Asks a second source when the first one finds nothing, or is slow about it.
 * Returns whatever is found first, and nothing only when both found nothing.
 */
export async function firstFound<Item>(
  ask: () => Promise<Item[]>,
  other: () => Promise<Item[]>,
  patience = PATIENCE,
): Promise<Item[]> {
  const found = async (answer: Promise<Item[]>) => {
    const items = await answer;
    if (items.length === 0) throw new Error("Nothing found");
    return items;
  };
  const first = ask();
  const early = await Promise.race([found(first).catch(() => undefined), pause(patience)]);
  if (early) return early;
  const second = other();
  return Promise.any([found(first), found(second)]).catch(async () => (await Promise.all([first, second])).flat());
}
