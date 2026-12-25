import { latestSync, nearbyProjects } from "@/cities/project-store";
import { findCity } from "@/cities";
import { distances } from "@/features/explore/view-state";
import { problem, readLocation } from "../lookup";

const WIDEST = distances.at(-1)!;

export async function GET(request: Request, { params }: RouteContext<"/api/[city]/nearby">) {
  const { city } = await params;
  if (!findCity(city)) return problem(404, "Unknown city");
  const center = readLocation(new URL(request.url).searchParams);
  if (!center) return problem(400, "Missing or invalid parameters");
  try {
    const [syncedAt, projects] = await Promise.all([latestSync(city), nearbyProjects(city, center, WIDEST)]);
    return Response.json({ syncedAt, projects });
  } catch (error) {
    console.error(error);
    return problem(502, "The saved projects are not answering");
  }
}
