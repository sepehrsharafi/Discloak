/** Wide or very sharp screens get the bigger photos. Preloading asks the same question, so nothing loads twice. */
const LARGE = "(min-width: 1500px), (min-width: 800px) and (min-resolution: 1.5dppx)";

const urlOf = (year: 1924 | 2024, large: boolean) => `/hero/${year}${large ? "" : "-small"}.avif`;

/** The old photo is the whole first screen. The one of today only shows where it is wiped. */
export function heroPhotos() {
  const large = matchMedia(LARGE).matches;
  return { then: urlOf(1924, large), now: urlOf(2024, large) };
}

/** What the browser can start loading from the HTML, before any JavaScript is there. */
export const heroPreloads = [
  { href: urlOf(1924, true), media: LARGE },
  { href: urlOf(1924, false), media: `not (${LARGE.split(", ").map((query) => `(${query})`).join(" or ")})` },
];
