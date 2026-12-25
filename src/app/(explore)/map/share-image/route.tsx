import type { NextRequest } from "next/server";
import { nearbyProjects } from "@/cities/project-store";
import { placeName } from "@/features/explore/map-metadata";
import { readView } from "@/features/explore/view-state";
import { shareImage } from "@/features/pages/share-image";
import { biggestOf } from "@/lib/size";
import { plural } from "@/lib/text";
import { site } from "@/site.config";

const RADIUS = 400;
const TOWERS = 5;

/** The share image for a link to an address on the map: what is coming around it. */
export async function GET(request: NextRequest) {
  const view = readView(request.nextUrl.searchParams);
  if (!view?.place.label) return shareImage({ headline: site.tagline });
  const { city, place } = view;
  const near = await nearbyProjects(city.id, place, RADIUS);
  const buildings = near.filter(({ kind }) => kind === "new_building");
  const unit = biggestOf(buildings)?.unit ?? "floors";
  const sizes = buildings.map((building) => building[unit] ?? 0).filter(Boolean).sort((a, b) => b - a).slice(0, TOWERS);
  return shareImage({
    context: city.name,
    headline: `What's coming to ${placeName(city, place.label, "")}?`,
    note: near.length > 0 ? `${plural(near.length, "project")} within ${RADIUS} m` : undefined,
    sizes,
    unit,
    subject: false,
  });
}
