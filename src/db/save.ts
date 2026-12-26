import { indexProjects } from "@/cities/project-index";
import type { OwnersFile } from "@/cities/france/owners";
import { streetsOf } from "@/cities/toronto/lobbying";
import type { Registration } from "@/cities/toronto/registry";
import type { StoredProject } from "@/cities/types";
import type { KnownBuilding } from "@/photos/known-buildings";
import type { StreetRow } from "@/streets/street-store";
import { query, transaction } from "@/db";
import { schema } from "./schema";

/** Rows per request. */
const AT_ONCE = 2_000;
/** A city never loses more than a fifth of its projects between two syncs. When it seems so, its records are not all there. */
const LEAST_LEFT = 0.8;

type Write = (sql: string, values?: unknown[]) => Promise<unknown>;

export const createTables = async () => {
  for (const statement of schema.split(/;\s*$/m)) if (statement.trim()) await query(statement);
};

/** Sends rows as one JSON value, which is far quicker than one by one. */
async function insertAll(write: Write, sql: string, city: string, rows: object[]) {
  for (let start = 0; start < rows.length; start += AT_ONCE) {
    await write(sql, [city, JSON.stringify(rows.slice(start, start + AT_ONCE))]);
  }
}

/** Throws when a download has far fewer projects than the last one. The missing ones would lose their pages. */
export async function checkComplete(city: string, projects: StoredProject[]) {
  const [{ count }] = await query<{ count: number }>("select count(*)::int as count from projects where city = $1", [city]);
  if (projects.length < count * LEAST_LEFT) {
    throw new Error(`only ${projects.length} projects came back instead of about ${count}, keeping the old ones. If that is right: npm run sync ${city} -- --fewer`);
  }
}

export const saveProjects = (city: string, syncedAt: string, stored: StoredProject[]) =>
  transaction(async (write) => {
    const { projects, areas } = indexProjects(stored);
    // Most projects are the same as last night. Only what changed is written.
    await insertAll(
      write,
      `insert into projects
       select $1, r.* from jsonb_to_recordset($2::jsonb) as r(key text, lat double precision, lon double precision,
         finished boolean, lot_id text, slug text, page_slug text, is_main boolean, size double precision, area_key text, data jsonb)
       on conflict (city, key) do update set lat = excluded.lat, lon = excluded.lon, finished = excluded.finished,
         lot_id = excluded.lot_id, slug = excluded.slug, page_slug = excluded.page_slug, is_main = excluded.is_main,
         size = excluded.size, area_key = excluded.area_key, data = excluded.data, changed_at = now()
       where (projects.data, projects.page_slug, projects.is_main) is distinct from (excluded.data, excluded.page_slug, excluded.is_main)`,
      city,
      projects,
    );
    await write("delete from projects where city = $1 and not key = any($2::text[])", [city, projects.map(({ key }) => key)]);
    await write("delete from areas where city = $1", [city]);
    await insertAll(
      write,
      `insert into areas select $1, r.* from jsonb_to_recordset($2::jsonb)
       as r(slug text, key text, parts text[], district text, buildings integer)`,
      city,
      areas,
    );
    await write("insert into synced values ($1, $2) on conflict (city) do update set at = excluded.at", [city, syncedAt]);
  });

export const savePhotos = (city: string, buildings: KnownBuilding[]) =>
  transaction(async (write) => {
    await write("delete from photos where city = $1", [city]);
    const rows = buildings.flatMap(({ keys, lat, lon, ...data }) => keys.map((address_key) => ({ address_key, lat, lon, data })));
    await insertAll(
      write,
      `insert into photos select $1, r.* from jsonb_to_recordset($2::jsonb)
       as r(address_key text, lat double precision, lon double precision, data jsonb)`,
      city,
      rows,
    );
  });

export const saveOwners = (city: string, { owners, privateLots }: Pick<OwnersFile, "owners" | "privateLots">) =>
  transaction(async (write) => {
    await write("delete from owners where city = $1", [city]);
    await write("delete from lots where city = $1", [city]);
    await insertAll(
      write,
      "insert into owners select $1, r.* from jsonb_to_recordset($2::jsonb) as r(number integer, name text, kind text, lots jsonb)",
      city,
      owners.map(({ name, kind, lots }, number) => ({ number, name, kind, lots })),
    );
    // Whoever is named last for a parcel counts, and a named owner counts more than a private one.
    const byLot = new Map<string, number | null>(privateLots.map((lot) => [lot, null]));
    owners.forEach(({ lots }, number) => lots.forEach(([lot]) => byLot.set(lot, number)));
    await insertAll(
      write,
      "insert into lots select $1, r.* from jsonb_to_recordset($2::jsonb) as r(lot_id text, owner integer)",
      city,
      [...byLot].map(([lot_id, owner]) => ({ lot_id, owner })),
    );
  });

export const saveStreets = (city: string, streets: StreetRow[]) =>
  query("insert into streets values ($1, $2) on conflict (city) do update set data = excluded.data", [city, JSON.stringify(streets)]);

export const saveLobbying = (city: string, registrations: Registration[]) =>
  transaction(async (write) => {
    await write("delete from lobbying where city = $1", [city]);
    await insertAll(
      write,
      "insert into lobbying select $1, r.* from jsonb_to_recordset($2::jsonb) as r(streets text[], data jsonb)",
      city,
      registrations.map((data) => ({ streets: streetsOf(data), data })),
    );
  });
