import { classifyOwner, displayName, hasNoOwner } from "../new-york/owners";
import { uniqueLots } from "../new-york/linked-buildings";
import type { LatLon, LinkedBuildings, Owner } from "../types";
import { addressFromLine } from "./addresses";

/** Governments by name. Companies can call themselves almost anything, but not this. */
const GOVERNMENT =
  /^(?:THE )?(?:(?:CITY|COUNTY|TOWN) OF [A-Z]+(?: [A-Z]+)?|STATE OF (?:FLORIDA|ILLINOIS|FL|IL|FLA|ILL)|COMMONWEALTH OF MASS(?:ACHUSETTS)?|(?:MIAMI-?\s?DADE|COOK) (?:COUNTY|COLLEGE)|UNITED STATES(?: OF AMERICA)?|USA|CHICAGO PARK DISTRICT|FOREST PRESERVE DISTRICT|(?:BOSTON|CHICAGO) (?:REDEVELOPMENT|HOUSING|TRANSIT|WATER AND SEWER) (?:AUTHORITY|AUTH|COMM(?:ISSION)?)|MASS(?:ACHUSETTS)? (?:BAY TRANSPORTATION|PORT|TURNPIKE) (?:AUTHORITY|AUTH)|(?:CHICAGO )?BOARD OF EDUCATION|(?:MIAMI-?\s?DADE COUNTY )?SCHOOL BOARD.*|PUBLIC BUILDING COMMISSION.*|DISTRICT OF COLUMBIA(?: HOUSING AUTHORITY)?|WASHINGTON METROPOLITAN AREA TRANSIT AUTHORITY|PHILADELPHIA (?:LAND BANK|HOUSING AUTH(?:ORITY)?)|COMMONWEALTH OF PENNSYLVANIA)$/;
/** Public bodies the way the land records shorten them, down to their spelling mistakes. */
const SHORTENED: Record<string, string> = {
  "CHICAGO CITY OF": "City of Chicago",
  "CHICAGO HSING AUTHORTI": "Chicago Housing Authority",
  "CHGO HOUSING AUTHORITY": "Chicago Housing Authority",
  "CHICAGO BOARD OF ED": "Chicago Board of Education",
  "CHICAGO TRANSIT AUTHOR": "Chicago Transit Authority",
  "CHICAGO CITYJR COLLEGE": "City Colleges of Chicago",
  "COOK COUNTY LAND BANK AUTHORITY": "Cook County Land Bank Authority",
  "METRO PIER & EXPO AUTH": "Metropolitan Pier and Exposition Authority",
  "IL ST TOLL HWY AUTH": "Illinois State Toll Highway Authority",
  "IL HOUSING DEV AUTH": "Illinois Housing Development Authority",
  "CITY OF BOSTON BY FCL": "City of Boston",
  "COMMWLTH OF MASS": "Commonwealth of Massachusetts",
  "COMM OF MASS": "Commonwealth of Massachusetts",
  "COMMONWEALTH OF MASS": "Commonwealth of Massachusetts",
  "MASS BAY TRANSPORTATION AUTH": "Massachusetts Bay Transportation Authority",
  "MASS BAY TRANSP AUTH": "Massachusetts Bay Transportation Authority",
  "MASS BAY TRANSPORTATION AUTHORITY": "Massachusetts Bay Transportation Authority",
  "MASSACHUSETTS BAY TRANS AUTH": "Massachusetts Bay Transportation Authority",
  "MASS TURNPIKE AUTHORITY": "Massachusetts Turnpike Authority",
  "MASS DEPT OF TRANSPORTATION": "Massachusetts Department of Transportation",
  "BOSTON REDEVELOPMENT AUTH": "Boston Redevelopment Authority",
  "CITY OF PHILA": "City of Philadelphia",
  "PHILADELPHIA HOUSING AUTH": "Philadelphia Housing Authority",
  "PHILA HOUSING AUTHORITY": "Philadelphia Housing Authority",
  "REDEVELOPMENT AUTHORITY": "Philadelphia Redevelopment Authority",
  "REDEVELOPMENT AUTHORITY O": "Philadelphia Redevelopment Authority",
  "SCHOOL DISTRICT OF PHILA": "School District of Philadelphia",
  "SEPTA": "Southeastern Pennsylvania Transportation Authority",
  "COMMONWEALTH OF PENNA": "Commonwealth of Pennsylvania",
  "COMMONWEALTH OF PENNSYLVA": "Commonwealth of Pennsylvania",
  "WMATA": "Washington Metropolitan Area Transit Authority",
  "THE UNITED STATE OF AMERICA": "United States of America",
};
/** The land records' word for a condominium as a whole, which nobody owns alone. */
const SHARED = /^REFERENCE ONLY$/;

const COMPANY = /\b(?:LLC|INC|CORP|LTD|LP|LLP|TRUST)\b/;

/** The owner as the site may show it: only clear companies and public bodies are named. */
export function ownerFrom(recorded: string, lotId: string, sourceUrl: string): Owner | null {
  // "HOWARD UNIVERSITY (LAND ONLY)" says what is owned, not by whom.
  const name = recorded.replace(/\s+/g, " ").replace(/ \((?:LAND|IMPS) ONLY\)| \(WMATA\)/i, "").trim();
  if (hasNoOwner(name) || SHARED.test(name.toUpperCase())) return null;
  const plain = name.toUpperCase().replace(/[.,]/g, "");
  if (SHORTENED[plain]) return { kind: "public_body", lotId, name: SHORTENED[plain], sourceUrl };
  const kind = GOVERNMENT.test(plain) && !COMPANY.test(plain) ? "public_body" : classifyOwner(name);
  return kind === "private" ? { kind, lotId } : { kind, lotId, name: displayName(name), sourceUrl };
}

type OwnedLot = LatLon & { lotId: string; line?: string | null; district: string };

/** Everything else recorded under the same name. Private and unknown owners get no answer at all. */
export async function linkedByName(
  recorded: string,
  lotId: string,
  sourceUrl: string,
  findLots: (name: string) => Promise<OwnedLot[]>,
): Promise<LinkedBuildings | null> {
  const owner = ownerFrom(recorded, lotId, sourceUrl);
  if (!owner || owner.kind === "private") return null;
  const buildings = (await findLots(recorded)).flatMap(({ line, ...lot }) => {
    const address = addressFromLine(line ?? "");
    return address && lot.lat && lot.lon ? [{ ...lot, address }] : [];
  });
  return { reason: "same_owner_name", buildings: uniqueLots(buildings, lotId), sourceUrl };
}
