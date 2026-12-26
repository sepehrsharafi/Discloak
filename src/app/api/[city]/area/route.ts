import { latestSync, projectsInArea } from "@/cities/project-store";
import { readArea } from "@/lib/area";
import { cityLookup, FROM_DATABASE } from "../lookup";

export const GET = cityLookup(
  (params) => readArea(params.get("corners")),
  async (_, corners, { id }) => {
    const [syncedAt, found] = await Promise.all([latestSync(id), projectsInArea(id, corners)]);
    return { syncedAt, ...found };
  },
  FROM_DATABASE,
);
