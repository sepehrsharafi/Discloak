import { latestSync, projectsInArea } from "@/cities/project-store";
import { findCity } from "@/cities";
import { readArea } from "@/lib/area";
import { problem } from "../lookup";

export async function GET(request: Request, { params }: RouteContext<"/api/[city]/area">) {
  const { city } = await params;
  if (!findCity(city)) return problem(404, "Unknown city");
  const corners = readArea(new URL(request.url).searchParams.get("corners"));
  if (!corners) return problem(400, "Missing or invalid parameters");
  try {
    const [syncedAt, found] = await Promise.all([latestSync(city), projectsInArea(city, corners)]);
    return Response.json({ syncedAt, ...found });
  } catch (error) {
    console.error(error);
    return problem(502, "The saved projects are not answering");
  }
}
