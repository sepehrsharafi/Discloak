import { defaultCity, findCity } from "@/cities";
import type { City, Place, ProjectKind } from "@/cities/types";
import { readArea } from "./area";

export const distances = [100, 200, 400] as const;
export type Distance = (typeof distances)[number];

export const kinds: ProjectKind[] = ["new_building", "conversion", "demolition"];

/** Everything worth sharing about the current view. It all lives in the URL. */
export type ViewState = {
  city: City;
  place: Place;
  distance: Distance;
  /** The corners of a drawn area, which takes the place of the circle around the address. See `readArea`. */
  area?: string;
  /** Only this kind of project, or every kind. */
  kind?: ProjectKind;
  /** The project that is open, if any. */
  project?: string;
  /** Whether the searched address itself is open, to see who is behind it. */
  owner?: boolean;
  /** Whether everything linked to the owner is lit up. */
  lights?: boolean;
  /** Whether the newest aerial photo takes the place of the drawn map. */
  satellite?: boolean;
  /** Where the time slider stands. Unset while the slider is closed. */
  year?: number;
};

/** The corners of the drawn area, or nothing when they make no shape. */
export function readDrawnArea(params: URLSearchParams) {
  const area = params.get("area");
  return area && readArea(area) ? area : undefined;
}

export function readView(params: URLSearchParams): ViewState | null {
  const [lat, lon] = (params.get("at") ?? "").split(",").map(Number);
  // Without a name it is a spot someone just clicked, whose address is still being looked up.
  const label = params.get("q") ?? "";
  const city = findCity(params.get("city") ?? defaultCity.id);
  if (!city || !params.has("at") || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return {
    city,
    place: {
      label,
      district: params.get("district") ?? "",
      lat,
      lon,
      lotId: params.get("lot") ?? undefined,
      ...(params.get("street") === "on" && { isStreet: true }),
    },
    distance: distances.find((distance) => distance === Number(params.get("within"))) ?? 200,
    area: readDrawnArea(params),
    kind: kinds.find((kind) => kind === params.get("kind")),
    project: params.get("project") ?? undefined,
    owner: params.get("owner") === "on",
    lights: params.get("lights") === "on",
    satellite: params.get("view") === "satellite",
    year: Number(params.get("year")) || undefined,
  };
}

/** The city someone is looking around in, without an address. */
export function readBrowsedCity(params: URLSearchParams): City | null {
  return params.has("at") ? null : (findCity(params.get("city") ?? "") ?? null);
}

export const browseHref = (city: Pick<City, "id">, area?: string) => `/map?city=${city.id}${area ? `&area=${area}` : ""}`;

type Destination = Partial<Omit<ViewState, "city">> & { city: Pick<City, "id">; place: Place };

export function viewHref({ city, place, distance, area, kind, project, owner, lights, satellite, year }: Destination) {
  const params = new URLSearchParams({ city: city.id });
  if (place.label) params.set("q", place.label);
  if (place.district) params.set("district", place.district);
  params.set("at", `${place.lat.toFixed(6)},${place.lon.toFixed(6)}`);
  if (place.lotId) params.set("lot", place.lotId);
  if (place.isStreet) params.set("street", "on");
  if (distance && distance !== 200) params.set("within", String(distance));
  if (area) params.set("area", area);
  if (kind) params.set("kind", kind);
  if (project) params.set("project", project);
  else if (owner) params.set("owner", "on");
  // They belong to whatever is open.
  if (lights && (project || owner)) params.set("lights", "on");
  if (satellite) params.set("view", "satellite");
  if (year) params.set("year", String(year));
  // Commas are fine in a query, and easier to read.
  return `/map?${params.toString().replaceAll("%2C", ",")}`;
}
