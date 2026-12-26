import { gunzipSync } from "node:zlib";
import { patiently } from "../shared/request";

/** These services drop a call now and then, so a failed one gets two more tries. */
export const download = (url: string, headers: Record<string, string> = {}) =>
  patiently(async () => {
    const response = await fetch(url, {
      headers: { "User-Agent": "city-data-sync", ...headers },
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
    return response;
  }).catch((cause) => {
    throw new Error(`Could not download ${url}`, { cause });
  });

export async function downloadJson<Answer>(url: string) {
  return (await (await download(url)).json()) as Answer;
}

export async function downloadGzip(url: string) {
  return gunzipSync(Buffer.from(await (await download(url)).arrayBuffer())).toString("utf8");
}
