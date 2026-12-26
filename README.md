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
| `npm run sync` | Downloads every city's projects into the database, with a copy in `data/`. `.github/workflows/sync.yml` does it every 2 days. `npm run sync paris` does one city. San Diego takes a few minutes, its file has 270 MB. A city that suddenly has over a fifth fewer projects is not saved, since its source is probably broken. If the drop is real: `npm run sync paris -- --fewer` |
| `npm run db:load` | Puts the copies in `data/` into the database, without downloading anything |
| `npx tsx src/cities/toronto/sync-lobbying.ts` | Refreshes Toronto's lobbying register. Weekly |
| `npx tsx src/cities/france/build-owners.ts` | Refreshes the owners in the French cities. Once a year, in autumn |
| `npm run photos` | Lists buildings that have a real photo on Wikimedia Commons. Once a month is plenty |
| `npm run streets` | Lists every street from OpenStreetMap, which the search needs for typing mistakes and for quiet streets. A few times a year is plenty. `npm run streets paris` does one city |
| `npm run hero` | Rebuilds the photos and stories on the start screen, from `data/`. The app has to be running, it knows the owners. `npm run hero paris` does one city |
| `npm run indexnow` | Tells Bing and others which pages changed in the last day. Runs after every sync once the variable `SITE_URL` is set on GitHub |
| `npm test` | Checks the rules: stages, owners, privacy, lobbying, wording |
| `npm run build` | Production build |

## Where things are

| Folder | What is in it |
|---|---|
| `src/site.config.ts` | Name, tagline and web address, in one place |
| `src/cities` | `types.ts` is the shape every city returns. Each city's folder is the only place that knows its datasets. `server.ts` keeps their answers for a while. `shared` has what many cities use: one client per kind of data portal, and shapes on the map |
| `src/db` | The database: its tables, and how the scripts fill them |
| `src/features/start` | Start screen: a few real projects, told one after the other |
| `src/features/explore` | The two map screens, around an address and for a whole city, and the frame they share |
| `src/features/search` | The search field with its suggestions, and the city picker |
| `src/features/changes`, `who`, `time` | What's changing, who's behind it, then and now |
| `src/features/map` | Everything drawn on the map |
| `src/streets` | The address search: the city's own list first, then the street put right, then a second source, then the street itself |
| `src/photos` | Finds a photo of exactly one building, or none |
| `src/features/pages` | Public pages for cities, neighborhoods and projects, with their share images and structured data |
| `SEO.md` | How the site gets found, and what is left to do for it |

## Adding a city

1. Write `src/cities/<city>` with a `City` in `index.ts`, a `CitySource` called `source` in `source.ts`, and `downloadProjects` in `projects.ts`. A city in the United States can use `src/cities/united-states`, which knows the usual words for permits, stages and addresses.
2. Add it to `src/cities/index.ts`.
3. Run `npm run sync <city>`, `npm run streets <city>` and `npm run photos <city>`.
