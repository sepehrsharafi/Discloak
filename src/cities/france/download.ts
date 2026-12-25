import { gunzipSync } from "node:zlib";

/** These services drop a call now and then, so a failed one gets two more tries. */
export async function download(url: string, headers: Record<string, string> = {}, triesLeft = 2): Promise<Response> {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "city-data-sync", ...headers },
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
    return response;
  } catch (error) {
    if (triesLeft === 0) throw new Error(`Could not download ${url}`, { cause: error });
    await new Promise((resume) => setTimeout(resume, 2000));
    return download(url, headers, triesLeft - 1);
  }
}

export async function downloadJson<Answer>(url: string) {
  return (await (await download(url)).json()) as Answer;
}

export async function downloadGzip(url: string) {
  return gunzipSync(Buffer.from(await (await download(url)).arrayBuffer())).toString("utf8");
}

/** Runs a few downloads at a time, to be gentle with public servers. */
export async function inTurns<Item, Result>(items: Item[], work: (item: Item) => Promise<Result>, lanes = 5) {
  const results: Result[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: lanes }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await work(items[index]);
      }
    }),
  );
  return results;
}

/** Reads semicolon-separated text with quotes into one record per line. */
export function parseTable(text: string): Record<string, string>[] {
  const lines = splitRows(text.replace(/^\uFEFF/, ""));
  const [names = [], ...rows] = lines;
  return rows
    .filter((row) => row.length === names.length)
    .map((row) => Object.fromEntries(names.map((name, index) => [name, row[index]])));
}

function splitRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (text[i + 1] === '"') cell += text[i++];
      else quoted = false;
    } else if (character === '"') quoted = true;
    else if (character === ";") {
      row.push(cell);
      cell = "";
    } else if (character === "\n") {
      rows.push([...row, cell.replace(/\r$/, "")]);
      row = [];
      cell = "";
    } else cell += character;
  }
  if (cell || row.length > 0) rows.push([...row, cell]);
  return rows;
}
