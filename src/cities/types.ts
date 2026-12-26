/**
 * The shapes every city returns. The interface only knows these, never which
 * city it is showing.
 */

export type LatLon = { lat: number; lon: number };

export type ProjectKind = "new_building" | "demolition" | "conversion";

export type Stage =
  | "proposed"
  | "plans_approved"
  | "approved_to_build"
  | "on_hold"
  | "finished";

export type Project = LatLon & {
  id: string;
  city: string;
  kind: ProjectKind;
  stage: Stage;
  /** As people write it in that city, house number included: "376 Schermerhorn Street", "12 Rue de Rivoli". */
  address: string;
  /** The borough, suburb or arrondissement. The city's own name where there is nothing finer. */
  district: string;
  /** The city's own id for the piece of land, if it helps to find the owner. */
  lotId?: string;
  /** Set while there is only a zoning application. Its approval says nothing about the plans of the building. */
  zoning?: boolean;
  floors?: number;
  homes?: number;
  filedOn?: string;
  permittedOn?: string;
  /** The neighborhood, for its own public page. Several names when the city joins them into one. */
  area?: string[];
  sourceUrl: string;
};

/** What the sync script saves. The rest is the same for every project of a city. */
export type StoredProject = Omit<Project, "city" | "sourceUrl">;

export type ListedProject = Project & {
  /** Meters from the searched spot. Missing in a drawn area, which has no middle. */
  distance?: number;
  /** Set when the project has its own public page. */
  pageSlug?: string;
};

export type NearbyProject = ListedProject & { distance: number };

/** A private owner carries nothing but the fact that it is private. */
export type Owner =
  | { kind: "private"; lotId: string }
  | {
      kind: "company" | "public_body";
      lotId: string;
      name: string;
      sourceUrl: string;
    };

export type LinkReason = "same_office" | "same_owner_name";

export type LinkedBuilding = LatLon & { lotId: string; address: string; district: string };

export type LinkedBuildings = {
  reason: LinkReason;
  buildings: LinkedBuilding[];
  sourceUrl: string;
};

export type Lobbying = {
  /** Missing where a filing lists clients and addresses, but not which belong together. */
  client?: string;
  firm: string;
  years: { year: number; paid: number }[];
  totalPaid: number;
  about: string;
  /** Addresses the filings name. One client can lobby about several. */
  sites: string[];
  officesContacted: string[];
  matchedBy: "address" | "company";
  sourceUrl: string;
};

export type AerialPhoto = {
  /**
   * 256 pixel web mercator tiles, with {z}, {x} and {y}. A WMS address with
   * {bbox-epsg-3857} works too. It has to load in a browser, without a key.
   */
  tileUrl: string;
  /** The closest zoom the photos really have. */
  maxZoom: number;
};

export type PhotoYear = AerialPhoto & { label: string; year: number };

/** The middle half of finished projects, in months from first permit, by number of homes. */
export type FinishMonths = { upTo: number; months: readonly [number, number] }[];

/** What the browser may know about a city. */
export type City = {
  /** Used in web addresses: "new-york". */
  id: string;
  name: string;
  country: string;
  /** The two letters of an American state. */
  state?: string;
  timeZone: string;
  /**
   * What its border is called on OpenStreetMap, where that is not the everyday name. False where
   * there are many councils without a border around them all.
   */
  osmBorder?: string | false;
  center: LatLon;
  /** Set where the districts are known by name everywhere, so "Brooklyn" can do without "New York". */
  famousDistricts?: boolean;
  /** Roughly the city limits. Clicks and searches outside are left alone. */
  bounds: { south: number; west: number; north: number; east: number };
  supports: { owners: boolean; lobbying: boolean };
  finishMonths?: FinishMonths;
  /** Set where the records are planning applications, so they say nothing about a building permit. */
  planningOnly?: boolean;
  /**
   * Oldest first. The last one doubles as the satellite view. Empty where no
   * city photos are free to use, which leaves that view to `aerial.ts`.
   */
  photoYears: PhotoYear[];
  /** Set where even the newest photo is old, coarse or slow. The satellite view then comes from `aerial.ts` too, if it can. */
  hasOldPhotosOnly?: true;
  photoCredit?: string;
  /** Who publishes the records, in the words their licence asks for. */
  dataCredit: { label: string; href: string };
  /** The same for the addresses, where they come from someone else. */
  addressCredit?: string;
  /** What these records are and are not, where that differs from building permits. One plain sentence. */
  note?: string;
  /** A few addresses with something going on nearby, for the start screen. */
  examples: Place[];
};

export type Place = LatLon & {
  label: string;
  district: string;
  lotId?: string;
  /** Set when it stands for a whole street and not for one address on it. */
  isStreet?: true;
};

/**
 * What the server can ask a city. One implementation per city. A call that
 * fails must throw, so an outage never looks like "nothing found".
 */
export type CitySource = {
  /** The public record behind a project, for people to check. */
  projectSourceUrl(project: StoredProject): string;
  /** Address suggestions while someone types, best first. Only places inside the city. */
  searchPlaces(query: string): Promise<Place[]>;
  /** The address at a point someone clicked, or null when there is none close by. */
  placeAt(point: LatLon): Promise<Place | null>;
  /** The rest exists only where `supports` says so. */
  owner?(lotId: string): Promise<Owner | null>;
  linkedBuildings?(lotId: string): Promise<LinkedBuildings | null>;
  lobbying?(query: { lotId?: string; address: string }): Promise<Lobbying[]>;
};
