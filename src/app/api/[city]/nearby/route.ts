import { latestSync, nearbyProjects } from "@/cities/project-store";
import { distances } from "@/lib/view-state";
import { cityLookup, FROM_DATABASE, readLocation } from "../lookup";

const WIDEST = distances.at(-1)!;

export const GET = cityLookup(
  readLocation,
  async (_, center, { id }) => {
    const [syncedAt, projects] = await Promise.all([latestSync(id), nearbyProjects(id, center, WIDEST)]);
    return { syncedAt, projects };
  },
  FROM_DATABASE,
);
