/** Safe to run again and again. */
export const schema = `
create table if not exists synced (
  city text primary key,
  at timestamptz not null
);

create table if not exists projects (
  city text not null,
  key text not null,
  lat double precision not null,
  lon double precision not null,
  finished boolean not null,
  lot_id text,
  -- Set for everything that could have a page of its own.
  slug text,
  -- The page to link to, which can belong to another permit at the same address.
  page_slug text,
  -- Whether this project speaks for its page.
  is_main boolean not null,
  size double precision not null,
  area_key text,
  data jsonb not null,
  primary key (city, key)
);
-- When something about it last changed. Search engines ask for that.
alter table projects add column if not exists changed_at timestamptz not null default now();
create index if not exists projects_spot on projects (city, lat, lon) where not finished;
create index if not exists projects_slug on projects (city, slug);
create index if not exists projects_lot on projects (city, lot_id);
create index if not exists projects_page on projects (city, size desc) where is_main;

create table if not exists areas (
  city text not null,
  slug text not null,
  key text not null,
  parts text[] not null,
  district text not null,
  -- How many new buildings. In spite of its name, also those without a page.
  pages integer not null,
  primary key (city, slug)
);

create table if not exists photos (
  city text not null,
  address_key text not null,
  lat double precision not null,
  lon double precision not null,
  data jsonb not null
);
create index if not exists photos_address on photos (city, address_key);

-- French parcels that belong to a company or a public body.
create table if not exists owners (
  city text not null,
  number integer not null,
  name text not null,
  kind text not null,
  lots jsonb not null,
  primary key (city, number)
);
-- Without an owner, a parcel is private.
create table if not exists lots (
  city text not null,
  lot_id text not null,
  owner integer,
  primary key (city, lot_id)
);

-- Every street of a city in one row, because a search always looks at them all.
create table if not exists streets (
  city text primary key,
  data jsonb not null
);

create table if not exists lobbying (
  city text not null,
  streets text[] not null,
  data jsonb not null
);
`;
