import type { Metadata } from "next";
import { findProject, syncedAt } from "@/cities/project-store";
import type { City } from "@/cities/types";
import { answerFor, kindLabels, stageLabel } from "@/lib/describe";
import { pageMetadata } from "@/lib/page-metadata";
import { districtName } from "@/lib/place-name";
import { readBrowsedCity, readView } from "@/lib/view-state";

/** Addresses come from the link, where anyone can write anything. Long enough for real ones. */
const LONGEST_NAME = 70;

export const placeName = (city: City, label: string, district: string) =>
  [label, district && districtName(city, district)].filter(Boolean).join(", ").slice(0, LONGEST_NAME);

/** What a shared link to the map says: the project that is open, the address, or the city. */
export async function mapMetadata(params: URLSearchParams): Promise<Metadata> {
  // The whole address, because Facebook reads the page this names and not the one that was shared.
  const common = { path: `/map?${params}` };
  const city = readBrowsedCity(params);
  if (city) {
    const title = `The map of ${city.name}`;
    const description = `Every new building, conversion and demolition on its way in ${city.name}, on one map.`;
    return pageMetadata({ ...common, title, description, alt: title, image: `/${city.id}/opengraph-image` });
  }

  const view = readView(params);
  const project = view?.project && (await findProject(view.city.id, view.project));
  if (view && project) {
    const place = `${project.address}, ${districtName(view.city, project.district)}`;
    const isNew = project.kind === "new_building";
    const title = isNew ? `What's being built at ${place}?` : `${kindLabels[project.kind]} at ${place}`;
    const description = `${place}: ${isNew ? answerFor(project, await syncedAt(view.city.id)) : `${stageLabel(project)}.`}`;
    const image = project.pageSlug ? `/${view.city.id}/${project.pageSlug}/opengraph-image` : imageOf(view.city, project.address, project);
    return pageMetadata({ ...common, title, description, alt: title, image });
  }

  if (view?.place.label) {
    const { label, district } = view.place;
    const place = placeName(view.city, label, district);
    const title = `What's coming to ${place}?`;
    const description = `See what's being built around ${place}, how tall it gets, how far along it is and who's behind it.`;
    return pageMetadata({ ...common, title, description, alt: title, image: imageOf(view.city, label, view.place) });
  }

  const title = "The map";
  return pageMetadata({ ...common, title, description: "Every new building, conversion and demolition on its way, on one map.", alt: title, image: "/cities/opengraph-image" });
}

const imageOf = (city: City, label: string, { lat, lon }: { lat: number; lon: number }) =>
  `/map/share-image?${new URLSearchParams({ city: city.id, q: label.slice(0, LONGEST_NAME), at: `${lat.toFixed(4)},${lon.toFixed(4)}` })}`;
