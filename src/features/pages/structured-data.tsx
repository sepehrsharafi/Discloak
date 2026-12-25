import type { Area, ProjectPage } from "@/cities/project-store";
import type { City, Project } from "@/cities/types";
import { stageLabel } from "@/lib/describe";
import { joinList } from "@/lib/text";
import { site } from "@/site.config";

type Thing = { "@type": string; [property: string]: unknown };

const absolute = (path: string) => `${site.url}${path}`;
const ORGANIZATION = { "@id": absolute("/#organization") };
const WEBSITE = { "@id": absolute("/#website") };

/** Says the same as the page, in the words of schema.org, for search engines and language models. */
export function StructuredData({ things }: { things: Thing[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": things });
  // Records are typed by strangers, so none of them may close the script.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }} />;
}

export const siteThings = (): Thing[] => [
  {
    "@type": "Organization",
    ...ORGANIZATION,
    name: site.name,
    url: absolute("/"),
    description: site.description,
    logo: { "@type": "ImageObject", url: absolute("/icon-512.png"), width: 512, height: 512 },
  },
  {
    "@type": "WebSite",
    ...WEBSITE,
    name: site.name,
    url: absolute("/"),
    description: site.description,
    inLanguage: "en",
    publisher: ORGANIZATION,
  },
];

export type Crumb = { name: string; path: string };

export const cityCrumb = (city: City): Crumb => ({ name: city.name, path: `/${city.id}` });
export const areaCrumb = (city: City, { slug, parts }: Area): Crumb => ({ name: joinList(parts), path: `/${city.id}/${slug}` });

type Page = {
  /** A finer kind of page, such as "CollectionPage". */
  type?: string;
  name: string;
  description: string;
  /** From the start screen to this page, which comes last. */
  crumbs: Crumb[];
  modified?: string;
  /** Where its share image is, if it has one. */
  image?: string;
  more?: Record<string, unknown>;
};

export function pageThings({ type = "WebPage", name, description, crumbs, modified, image, more }: Page): Thing[] {
  const url = absolute(crumbs.at(-1)!.path);
  return [
    {
      "@type": type,
      "@id": url,
      url,
      name,
      description,
      inLanguage: "en",
      isPartOf: WEBSITE,
      publisher: ORGANIZATION,
      breadcrumb: { "@id": `${url}#breadcrumb` },
      ...(modified && { dateModified: modified }),
      ...(image && { primaryImageOfPage: { "@type": "ImageObject", url: absolute(image), width: 1200, height: 630 } }),
      ...more,
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [{ name: site.name, path: "/" }, ...crumbs].map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: absolute(crumb.path),
      })),
    },
  ];
}

export const listOf = (items: Crumb[]) => ({
  "@type": "ItemList",
  numberOfItems: items.length,
  itemListElement: items.map(({ name, path }, index) => ({ "@type": "ListItem", position: index + 1, name, url: absolute(path) })),
});

export const pageCrumb = ({ slug, main }: ProjectPage): Crumb => ({ name: main.address, path: `/${main.city}/${slug}` });

export const cityPlace = ({ name, country, center, bounds }: City) => ({
  "@type": "City",
  name,
  containedInPlace: { "@type": "Country", name: country },
  geo: [
    { "@type": "GeoCoordinates", latitude: center.lat, longitude: center.lon },
    { "@type": "GeoShape", box: `${bounds.south} ${bounds.west} ${bounds.north} ${bounds.east}` },
  ],
});

/** The building site. Whatever is not known is left out. */
export function sitePlace(city: City, project: Project) {
  const { address, lat, lon, floors, homes } = project;
  const facts = { Floors: floors, Homes: homes, Stage: stageLabel(project) };
  return {
    "@type": "Place",
    name: address,
    address: { "@type": "PostalAddress", streetAddress: address, addressLocality: city.name, addressCountry: city.country },
    geo: { "@type": "GeoCoordinates", latitude: lat, longitude: lon },
    additionalProperty: Object.entries(facts)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => ({ "@type": "PropertyValue", name, value })),
  };
}

/** The records of a city, so that they can be found as data too. */
export const cityDataset = (city: City, modified: string): Thing => ({
  "@type": "Dataset",
  "@id": absolute(`/${city.id}#dataset`),
  name: `New buildings planned or under way in ${city.name}`,
  description: `New buildings in ${city.name} that are proposed, approved or being built, with their address, floors, homes and stage. Collected from ${city.dataCredit.label}. ${city.note ?? ""}`.trim(),
  url: absolute(`/${city.id}`),
  isBasedOn: city.dataCredit.href,
  isAccessibleForFree: true,
  creator: ORGANIZATION,
  dateModified: modified,
  spatialCoverage: cityPlace(city),
  variableMeasured: ["Address", "Floors", "Homes", "Stage"],
});
