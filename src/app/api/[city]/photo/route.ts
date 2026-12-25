import { buildingPhoto } from "@/photos";
import { findCity } from "@/cities";
import { problem, readAddress, readLocation } from "../lookup";

export async function GET(request: Request, { params }: RouteContext<"/api/[city]/photo">) {
  const { city } = await params;
  if (!findCity(city)) return problem(404, "Unknown city");
  const search = new URL(request.url).searchParams;
  const [location, address] = [readLocation(search), readAddress(search)];
  if (!location || !address) return problem(400, "Missing or invalid parameters");
  try {
    return Response.json(await buildingPhoto(city, { ...location, address }));
  } catch (error) {
    console.error(error);
    return problem(502, "The photo service is not answering");
  }
}
