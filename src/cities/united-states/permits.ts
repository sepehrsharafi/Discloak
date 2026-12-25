import { contains, distanceBetween } from "@/lib/geo";
import { monthsAgo } from "../records";
import type { City, StoredProject } from "../types";
import { addressFromLine, isType } from "./addresses";
import { type Filing, onePerSite } from "./sites";

/** Map layers count time in milliseconds. */
export const dayOfTime = (time?: number | null) => (time ? new Date(time).toISOString().slice(0, 10) : undefined);

/** Dates some records set in the future, which can only be a slip or a plan. */
export const pastDay = (day?: string, today = monthsAgo(0)) => (day && day <= today ? day : undefined);

const MONTHS_TO_BUILD = { house: 24, larger: 48 };

/** Some cities never say when a building is done, and the others forget it now and then. By then it nearly always is. */
export const isProbablyDone = (permittedOn = "", homes?: number, today = new Date()) =>
  permittedOn < monthsAgo(homes && homes <= 2 ? MONTHS_TO_BUILD.house : MONTHS_TO_BUILD.larger, today);

/** What comes after the street in one line: a city, an apartment, one of several buildings. */
const REST_OF_LINE = /,.*$|\s*(?:#|\b(?:BLDG|BUILDING|UNITS?|APT|STE|SUITE|LOTS?|TRLR|FLOOR)\b(?!\s+(?:ST|AVE?|RD|DR|LN|CT|WAY|BLVD)\b)).*$/gi;

/** "430 W 2ND AVE SFR", "2021 GALLATIN PIKE N 280" and "7807 E MAIN ST G25", but not "71 HWY 290" or "12 AVENUE C". */
const UNIT_AT_END = /^(\d+\S* .*\S (\S{2,})(?: [NSEW])?) (?:[A-Z]?\d+[A-Z]?|[A-DF-MO-RT-VX-Z]|SF[RD]|ADU|(?:1\/2 )?DUPLEX|TOWNHOME|-)$/i;
const NUMBERED_ROAD = /^(?:HWY|HIGHWAY|LOOP|LP|SPUR)$/i;

function withoutUnit(line: string) {
  const [, rest, type = ""] = line.match(UNIT_AT_END) ?? [];
  const isStreet = (isType(type.toUpperCase()) || /^PIKE$/i.test(type)) && !NUMBERED_ROAD.test(type);
  return rest && (isStreet || line.endsWith(" -")) ? rest : line;
}

export const siteAddress = (line?: string | null) =>
  addressFromLine(withoutUnit((line ?? "").replace(/\s+/g, " ").replace(REST_OF_LINE, "").replace(/ -[A-Z]{0,3}$/i, "").trim()));

const LARGE = 100;
const SAME_COMPLEX = 500;

/** Every building of a complex can carry the total of all of them. Only the first one keeps it, or 300 homes would look like 3,000. */
export function countedOnce(projects: StoredProject[]) {
  const totals = new Map<number, StoredProject[]>();
  return projects.map((project) => {
    const { homes = 0 } = project;
    if (homes < LARGE) return project;
    const same = totals.get(homes) ?? [];
    if (same.some((other) => distanceBetween(other, project) <= SAME_COMPLEX)) return { ...project, homes: undefined };
    totals.set(homes, [...same, project]);
    return project;
  });
}

/** One project per site. A few permits are pinned to a place far outside their city. */
export const projectsIn = (city: City, filings: Filing[]) =>
  countedOnce(onePerSite(
    filings
      .filter(({ project }) => contains(city.bounds, project))
      .map(({ keys, project }) => {
        const { kind, stage, permittedOn, homes } = project;
        const isOld = kind !== "demolition" && stage === "approved_to_build" && permittedOn && isProbablyDone(permittedOn, homes);
        // The same permit can be listed under several addresses.
        return { keys: [...keys, project.id], project: isOld ? { ...project, stage: "finished" } : project };
      }),
  ));

/* ---------- What a permit is for ---------- */

/** Things that stand beside a building, or are gone after a while. */
const MINOR =
  /\b(?:garages?|sheds?|carports?|decks?|porch(?:es)?|patio|pergolas?|gazebos?|pavilions?|canop(?:y|ies)|awnings?|fenc(?:e|es|ing)|walls?|signs?|signage|pools?|spa|cabanas?|trash|dumpsters?|enclosures?|antennas?|cell|monopole|telecom\w*|towers?|generators?|equipment|tents?|stages?|trailers?|temporary|temp|portables?|kiosks?|guard ?(?:house|shack|booth)s?|gate ?house|restrooms?|dugouts?|bleachers?|playgrounds?|shade|(?<!self[ -])(?<!mini[ -])storage (?:buildings?|sheds?|containers?|units?|rooms?)|tanks?|silos?|pump ?(?:house|station)?|lift station|bus shelters?|solar|ramps?|stairs?|mail ?(?:box|kiosk)(?:es|s)?|racks?|barns?|greenhouses?|bridge|pier|dock|bulkhead|parking lots?|site ?work|grading|foundation only|containers?)\b/i;
const WHOLE =
  /\b(?:dwellings?|famil(?:y|ies)|S\.?F\.?[DRH]\b|residen(?:ce|ces|tial)|homes?|houses?|townho\w+|rowho\w+|(?:du|tri|four|quad|six)-?plex\w*|apartments?|condo\w*|[ASM]\.?D\.?U\b|multi-?family|mixed[- ]use|stor(?:y|ies)|hotel|motel|offices?|retail|restaurant|warehouses?|school|church|clinic|hospital|bank|stores?|shops?|facility|shell|buildings?|bldgs?|cent(?:er|re)|library|theater|gym\w*|laborator\w+|dormitor\w+|car ?wash|self[ -]storage|mini[ -]storage|data ?center|fire station|drive[- ]?thru)\b/i;

/** Whatever comes first is what the permit is for: "garage for a new house", or "new house with a garage". */
export function isMinor(work = "") {
  const minor = work.search(MINOR);
  const whole = work.search(WHOLE);
  return minor >= 0 && (whole < 0 || minor < whole);
}

const NEW = /\b(?:new|construct(?:ion|ing)?|erect(?:ion|ing)?|build(?:ing)? (?:an?|one|two|three|\d+)|ground[- ]?up|proposed|shell|developments?)\b/i;
const ON_AN_OLD_BUILDING =
  /\b(?:tenant|interior|remodel\w*|renovat\w*|alter\w*|additions?|repairs?|replac\w*|re-?roof\w*|build-?outs?|T\.?I\.?(?= )|finish[- ]?outs?|conver(?:t|ts|ting|sion)\b|change of (?:use|occupancy)|existing|rehab\w*|restor\w*|reconstruct\w*|install\w*|legali[sz]\w*|upgrades?|expan\w+|demoli\w+)\b/i;

/** For permits that do not say it in a column: only when the text leaves no doubt. */
export function isNewBuilding(work = "") {
  const start = work.search(NEW);
  if (start < 0 || isMinor(work)) return false;
  const whole = work.slice(start).search(WHOLE);
  if (whole < 0 || whole > 120) return false;
  // "Demolish the existing house. Build a new one" is still a new house.
  return !ON_AN_OLD_BUILDING.test(work.slice(start, start + whole)) && !/^.{0,60}\b(?:tenant|interior|remodel|renovat|alter|addition|repair|replace|re-?roof|conver|change of)/i.test(work);
}

const PART_OF_A_BUILDING = /\b(?:interior|partial|selective|garages?|sheds?|carports?|porch(?:es)?|decks?|pools?|chimneys?|non-?structural|accessory|canopy|signs?)\b/i;

/** Tearing down a house with its garage counts, tearing down just the garage does not. */
export function isWholeDemolition(work = "") {
  const part = work.search(PART_OF_A_BUILDING);
  const whole = work.search(WHOLE);
  return part < 0 || (whole >= 0 && whole < part && !/\b(?:interior|partial|selective)\b/i.test(work));
}
