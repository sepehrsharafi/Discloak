import { firstStories, type Story } from "./stories";

/** The same question as `isAcross` in cloak.ts. Preloading asks it too, so nothing loads twice. */
const WIDE = "(min-width: 700px) and (min-aspect-ratio: 11/10)";

const urlOf = ({ photos }: Story, time: "then" | "now", tall: boolean) => `${photos}-${time}${tall ? "-tall" : ""}.avif`;

/** The same piece of the city long ago and today. */
export function photosOf(story: Story) {
  const tall = !matchMedia(WIDE).matches;
  return { then: urlOf(story, "then", tall), now: urlOf(story, "now", tall), tall };
}

/** What the browser can start loading from the HTML, before any JavaScript is there. */
export const heroPreloads = [
  { href: urlOf(firstStories[0], "then", false), media: WIDE },
  { href: urlOf(firstStories[0], "then", true), media: `not (${WIDE})` },
];
