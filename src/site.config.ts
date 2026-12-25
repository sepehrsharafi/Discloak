/** The one place the name, tagline and web address live. */
export const site = {
  name: "Discloak",
  tagline: "See what's coming to your street, and who's behind it.",
  homeTitle: "Discloak - What's being built near you, and who's behind it",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001",
} as const;
