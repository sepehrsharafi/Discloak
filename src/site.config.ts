/** Vercel knows the address of the site by itself, once "Automatically expose System Environment Variables" is on. */
const onVercel = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
const address = process.env.NEXT_PUBLIC_SITE_URL || (onVercel ? `https://${onVercel}` : "http://localhost:3001");

/** The one place the name, tagline and web address live. */
export const site = {
  name: "Discloak",
  tagline: "See what's coming to your street, and who's behind it.",
  homeTitle: "Discloak - What's being built near you, and who's behind it",
  description:
    "Look up any address and see what's being built around it: how tall, how many homes, how far along, and who's behind it. From official open records in the US, Canada, the UK, France and Australia.",
  url: address.replace(/\/+$/, ""),
} as const;
