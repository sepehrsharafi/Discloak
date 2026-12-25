import type { LatLon } from "../types";
import { splitAddress } from "../australia/addresses";

/**
 * The NSW Planning Portal's open data. It is asked with headers rather than a
 * web address, and a page of a thousand filings takes it 10 to 30 seconds.
 */
const API = "https://api.apps1.nsw.gov.au/eplanning/data/v0";
const PAGE_SIZE = 1000;
const AT_ONCE = 6;
const ATTEMPTS = 5;

/** Metropolitan Sydney: every council except the mostly rural Blue Mountains, Hawkesbury and Wollondilly. */
const COUNCILS = [
  "Bayside Council", "Blacktown City Council", "Burwood Council", "Camden Council", "Campbelltown City Council",
  "Canterbury-Bankstown Council", "City of Canada Bay Council", "City of Parramatta Council",
  "Council of the City of Sydney", "Cumberland Council", "Fairfield City Council", "Georges River Council",
  "Inner West Council", "Ku-ring-gai Council", "Lane Cove Municipal Council", "Liverpool City Council",
  "Mosman Municipal Council", "North Sydney Council", "Northern Beaches Council", "Penrith City Council",
  "Randwick City Council", "Ryde City Council", "Strathfield Municipal Council", "Sutherland Shire Council",
  "The Council of the Municipality of Hunters Hill", "The Council of the Shire of Hornsby",
  "The Hills Shire Council", "Waverley Council", "Willoughby City Council", "Woollahra Municipal Council",
];

/** Below this it is nearly always an extension, a pool or a fit-out. In Australian dollars. */
const WORTH_BUILDING = 500_000;

type RawFiling = {
  PlanningPortalApplicationNumber: string;
  ApplicationStatus: string;
  LodgementDate?: string;
  DeterminationDate?: string;
  CostOfDevelopment?: number;
  VariationToDevelopmentStandardsApprovedFlag?: string;
  DevelopmentType?: { DevelopmentType: string }[];
  Location?: {
    FullAddress?: string;
    X?: string;
    Y?: string;
    StreetNumber1?: string;
    StreetNumber2?: string;
    StreetName?: string;
    StreetType?: string;
    StreetSuffix?: string;
    Suburb?: string;
  }[];
  // Applications and complying certificates count homes and floors in one way,
  NumberOfNewDwellings?: number;
  NumberOfStoreys?: number;
  NumberOfDemolitionDwellings?: number;
  // construction certificates in another.
  UnitsProposed?: number;
  StoreysProposed?: number;
};

export type Site = LatLon & {
  houseNumber: string;
  street: string;
  suburb: string;
  /** Typed in by hand instead of picked from the state's list, so it may be misspelled. */
  byHand: boolean;
};

export type Filing = {
  id: string;
  status: string;
  filedOn: string;
  decidedOn?: string;
  cost: number;
  types: string[];
  /** Large sites have several. Only complete addresses count. */
  sites: Site[];
  homes?: number;
  floors?: number;
  /** Homes that go. Only complying certificates say. */
  homesRemoved: number;
  /** Set when a departure from the planning rules was asked for and allowed. */
  exceptionAllowed: boolean;
};

export type Filings = {
  /** Development applications, decided by a council, a panel or a court. */
  applications: Filing[];
  /** Complying development certificates: standard buildings, approved and permitted in one go. */
  complying: Filing[];
  /** Construction certificates, which an approved application needs before work may start. */
  permits: Filing[];
  /** Occupation certificates. */
  completions: Filing[];
};

/** Some empty fields arrive as the word "null". */
const present = (value?: string) => (value && value !== "null" ? value.trim() : "");

function sitesOf(raw: RawFiling): Site[] {
  return (raw.Location ?? []).flatMap((place) => {
    const houseNumber = [place.StreetNumber1, place.StreetNumber2].map(present).filter(Boolean).join("-");
    const street = [place.StreetName, place.StreetType, place.StreetSuffix].map(present).filter(Boolean).join(" ");
    const suburb = present(place.Suburb);
    // One address in twenty only comes as a line of text.
    const byHand = !/^\d/.test(houseNumber) || !street || !suburb;
    const address = byHand ? splitAddress(place.FullAddress ?? "") : { houseNumber, street, suburb };
    const [lat, lon] = [Number(place.Y), Number(place.X)];
    return address && lat && lon ? [{ ...address, lat, lon, byHand }] : [];
  });
}

const day = (value?: string) => value?.slice(0, 10);

export function readFiling(raw: RawFiling): Filing {
  return {
    id: raw.PlanningPortalApplicationNumber,
    status: raw.ApplicationStatus,
    filedOn: day(raw.LodgementDate) ?? "",
    decidedOn: day(raw.DeterminationDate),
    cost: raw.CostOfDevelopment ?? 0,
    types: raw.DevelopmentType?.map((type) => type.DevelopmentType.trim()) ?? [],
    sites: sitesOf(raw),
    homes: raw.NumberOfNewDwellings ?? raw.UnitsProposed,
    floors: raw.NumberOfStoreys ?? raw.StoreysProposed,
    homesRemoved: raw.NumberOfDemolitionDwellings ?? 0,
    exceptionAllowed: raw.VariationToDevelopmentStandardsApprovedFlag === "Y",
  };
}

type Page = { TotalPages: number; Application: RawFiling[] };

async function fetchPage(dataset: string, filters: object, page: number): Promise<Page> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${API}/${dataset}`, {
        headers: { PageSize: String(PAGE_SIZE), PageNumber: String(page), filters: JSON.stringify({ filters }) },
        signal: AbortSignal.timeout(120_000),
      });
      const answer = (await response.json()) as Partial<Page>;
      if (!answer.Application || !answer.TotalPages) throw new Error(`${dataset} answered ${response.status}`);
      return { TotalPages: answer.TotalPages, Application: answer.Application };
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 3000));
    }
  }
}

async function fetchFilings(dataset: string, since: string, filters: object = {}) {
  const query = { CouncilName: COUNCILS, LodgementDateFrom: since, ...filters };
  const first = await fetchPage(dataset, query, 1);
  // A filing that arrives during the download can push another onto the next page.
  const filings = new Map(first.Application.map((raw) => [raw.PlanningPortalApplicationNumber, readFiling(raw)]));
  let next = 2;
  const work = async () => {
    while (next <= first.TotalPages) {
      const page = await fetchPage(dataset, query, next++);
      for (const raw of page.Application) filings.set(raw.PlanningPortalApplicationNumber, readFiling(raw));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return [...filings.values()];
}

/** Everything lodged since a day. Takes around ten minutes, nearly all of it waiting. */
export async function downloadFilings(since: string, demolitionsSince: string): Promise<Filings> {
  const large = { CostOfDevelopmentFrom: WORTH_BUILDING };
  return {
    applications: await fetchFilings("OnlineDA", since, { ...large, ApplicationType: ["Development Application"] }),
    complying: [
      ...(await fetchFilings("OnlineCDC", since, large)),
      // Taking a house down costs far less than building one.
      ...(await fetchFilings("OnlineCDC", demolitionsSince, { CostOfDevelopmentTo: WORTH_BUILDING - 1 })),
    ],
    permits: await fetchFilings("OnlineCC", since, large),
    // These rarely carry a cost.
    completions: await fetchFilings("OC", since),
  };
}
