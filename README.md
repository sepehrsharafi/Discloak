# Discloak

See what's coming to your street, and who's behind it.
The cities are listed in `src/cities/index.ts`. What each one can show depends on what it publishes.

## Run it

```bash
npm install
npm run dev      # http://localhost:3001
```

It needs a Postgres database from [Neon](https://neon.tech), the free plan is enough. Put its address into `.env.local` as `DATABASE_URL`, then fill it once with `npm run sync`, or with `npm run db:load` if you have a `data/` folder.

No other keys are needed. To raise the request limits, copy `.env.example` to `.env.local` and add a free Socrata token. San Francisco turns down quick searches in a row without one. Cities without aerial photos of their own get a satellite view once there is a key for one, see the same file.

| Command | What it does |
|---|---|
| `npm run sync` | Downloads every city's projects into the database, with a copy in `data/`. `.github/workflows/sync.yml` does it every night. `npm run sync paris` does one city. San Diego takes a few minutes, its file has 270 MB |
| `npm run db:load` | Puts the copies in `data/` into the database, without downloading anything |
| `npx tsx src/cities/toronto/sync-lobbying.ts` | Refreshes Toronto's lobbying register. Weekly |
| `npx tsx src/cities/france/build-owners.ts` | Refreshes the owners in the French cities. Once a year, in autumn |
| `npm run photos` | Lists buildings that have a real photo on Wikimedia Commons. Once a month is plenty |
| `npm run hero` | Rebuilds the two aerial photos behind the start screen |
| `npm test` | Checks the rules: stages, owners, privacy, lobbying, wording |
| `npm run build` | Production build |

## Where things are

| Folder | What is in it |
|---|---|
| `src/site.config.ts` | Name, tagline and web address, in one place |
| `src/cities` | `types.ts` is the shape every city returns. Each city's folder is the only place that knows its datasets |
| `src/db` | The database: its tables, and how the scripts fill them |
| `src/features/start` | Start screen: the 1924 city that wipes away to today |
| `src/features/explore` | The main screen, its panel, the search and the URL |
| `src/features/changes`, `who`, `time` | What's changing, who's behind it, then and now |
| `src/features/map` | Everything drawn on the map |
| `src/photos` | Finds a photo of exactly one building, or none |
| `src/features/pages` | Public pages for cities, neighborhoods and projects |

## Adding a city

1. Write `src/cities/<city>` with a `City` in `index.ts`, a `CitySource` in `source.ts`, and `downloadProjects` in `projects.ts`.
2. Add it to `src/cities/index.ts` and `src/cities/server.ts`.
3. Run `npm run sync <city>` and `npm run photos <city>`.
