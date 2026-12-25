/**
 * Tells Bing, and everyone else who takes part in IndexNow, which pages changed in the last day.
 * `npm run indexnow` belongs right after a sync. ChatGPT and Copilot search with Bing too.
 */
import { close, query } from "../src/db";
import { loadKeys } from "../src/db/keys";

/** Not a secret. The file with the same name in `public` proves that the site is ours. */
const KEY = "14c83e8f8d628982472bcf9e1b1b69b3";
/** The most they take at once. */
const AT_ONCE = 10_000;

loadKeys();
// Only now, because it reads the address of the site when it loads.
const { site } = await import("../src/site.config");
const { host, protocol } = new URL(site.url);
if (protocol !== "https:") throw new Error("NEXT_PUBLIC_SITE_URL has to be the public address of the site, see .env.example");

const changed = await query<{ city: string; slug: string }>(
  "select city, slug from projects where is_main and changed_at > now() - interval '1 day' order by size desc",
);
await close();

const cities = [...new Set(changed.map(({ city }) => city))];
const urls = [...cities.map((city) => `${site.url}/${city}`), ...changed.map(({ city, slug }) => `${site.url}/${city}/${slug}`)];
for (let start = 0; start < urls.length; start += AT_ONCE) {
  const answer = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key: KEY, keyLocation: `${site.url}/${KEY}.txt`, urlList: urls.slice(start, start + AT_ONCE) }),
  });
  if (!answer.ok) throw new Error(`IndexNow said ${answer.status}: ${await answer.text()}`);
}
console.log(`${urls.length} pages reported`);
