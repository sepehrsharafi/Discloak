import type { PhotoYear } from "../types";

/** Aerial photos of the national mapping agency IGN. The years come from its own flight records. */
type Layer = Omit<PhotoYear, "tileUrl"> & { name: string; style: string; format: "jpeg" | "png"; grid: string };

const tiles = ({ name, style, format, grid, ...photo }: Layer): PhotoYear => ({
  ...photo,
  tileUrl:
    `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${name}&STYLE=${style}&FORMAT=image/${format}` +
    `&TILEMATRIXSET=${grid}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`,
});

const historic = (label: string, name: string, grid: string) =>
  tiles({ label, year: Number(label.slice(0, 4)), name, style: "BDORTHOHISTORIQUE", format: "png", grid, maxZoom: 18 });

const recent = (year: number, maxZoom: 18 | 19, grid: string, name = `ORTHOIMAGERY.ORTHOPHOTOS${year}`) =>
  tiles({ label: String(year), year, name, style: "normal", format: "jpeg", grid, maxZoom });

/** The first two are put together from flights of several years, which differ from city to city. */
const oldest = (fifties: string, seventies: string) => [
  historic(fifties, "ORTHOIMAGERY.ORTHOPHOTOS.1950-1965", "PM_0_18"),
  historic(seventies, "ORTHOIMAGERY.ORTHOPHOTOS.1965-1980", "PM_3_18"),
];

const sharedYears = [
  recent(2003, 18, "PM_6_18"),
  recent(2008, 18, "PM_6_18"),
  recent(2011, 18, "PM_6_18"),
  recent(2014, 18, "PM_0_18"),
];

export const parisPhotos = [
  ...oldest("1949", "1965"),
  ...sharedYears,
  recent(2018, 18, "PM_0_18"),
  recent(2021, 19, "PM_6_19"),
  recent(2024, 19, "PM_6_19"),
];

const southern = (fifties: string, seventies: string) => [
  ...oldest(fifties, seventies),
  ...sharedYears,
  recent(2017, 18, "PM_0_18"),
  recent(2020, 19, "PM_6_19"),
  recent(2023, 19, "PM_6_19"),
  recent(2026, 19, "PM_0_19", "ORTHOIMAGERY.ORTHOPHOTOS.RVB-EXPRESS.2026"),
];

export const lyonPhotos = southern("1953–56", "1976–79");
export const marseillePhotos = southern("1953–55", "1968–79");

export const photoCredit = "Photos: IGN, BD ORTHO";
