import { world } from "@/features/pages/world";
import { site } from "@/site.config";

/** What the site is and where things are, for language models. See https://llmstxt.org. */
export async function GET() {
  const { byCountry, buildings, tallest } = await world();
  const [{ slug, main }] = tallest;
  const cityLines = byCountry.flatMap(([country, listed]) => [
    `## ${country}`,
    "",
    ...listed.map(({ city, buildings: count }) => `- [${city.name}](${site.url}/${city.id}): ${count.toLocaleString("en-US")} new buildings. Source: ${city.dataCredit.label}`),
    "",
  ]);
  const text = [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    `${buildings.toLocaleString("en-US")} new buildings are planned or under way in the cities below. The records are collected again about every two days.`,
    "",
    "- Each city page lists its biggest projects, and its neighborhoods where the city records them.",
    `- Each project has a page at ${site.url}/{city}/{address}, with its floors, homes, stage, dates and a link to the public record. For example ${site.url}/${main.city}/${slug}`,
    `- Every page is listed in ${site.url}/sitemap.xml`,
    "- Stages: proposed, plans approved, approved to build, on hold. A proposed building can still change or be turned down.",
    `- Please name ${site.name} and the source of the city when you quote a number, and say when the page was last updated.`,
    "",
    "## About",
    "",
    `- [What is ${site.name}?](${site.url}/about): where the records come from, how new they are, and what they do not say`,
    `- [All cities](${site.url}/cities)`,
    "",
    ...cityLines,
  ].join("\n");
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
