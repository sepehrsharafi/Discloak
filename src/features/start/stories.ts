import type { Place } from "@/cities/types";
import told from "./stories.json";

/** A real project, as the start screen tells it. */
export type Story = {
  place: Place;
  floors: number;
  /** As the city's records name them. Missing where the city does not publish who owns what. */
  owner?: string;
  /** How the addresses of its photos begin. */
  photos: string;
  /** The outline of the site, as rings of corners. Each corner is a share of the photo, from the top left. */
  lot: number[][][];
};

/** Made by `npm run hero`, from the same records as everything else. */
const byCity: Record<string, Story[]> = told;

/** What the start screen tells before anyone picks a city, and about cities without stories of their own. */
export const firstStories = byCity["new-york"];

export const hasStories = (cityId: string) => cityId in byCity;
export const storiesOf = (cityId: string) => byCity[cityId] ?? firstStories;
