import type { ProjectKind } from "../types";

/** What the form, the description and the figures of an application say. */
export type Proposal = {
  /** The form that was filled in: "Full planning permission", "Prior Approval: Demolition of building". */
  form: string;
  /** Tidied with `tidyDescription`. */
  description: string;
  homes: number;
  /** Homes there before. */
  homesBefore: number;
  floors: number;
  /** New floor space that is not for homes, in square meters. */
  workspace: number;
};

/** Below these sizes a conversion is a matter for the neighbors, not for the neighborhood. */
const MAJOR_CONVERSION = { homes: 5, workspace: 1000 };
/** On a site this big, a kept facade or a small extension is a detail. */
const LARGE_SITE = { homes: 50, workspace: 5000 };
/** Without homes and smaller than this, a building is a shed, a kiosk or a changing room. */
const REAL_BUILDING = 100;

const HOMES =
  "dwellings?|dwelling ?houses?|houses?|bungalows?|town ?houses?|cottages?|maisonettes?|flats?|apartments?|homes?|villas?|residences?|(?:residential|self contained|dwelling) units?";
const BUILDINGS =
  "buildings?|blocks?|towers?|scheme|warehouses?|schools?|hotels?|church|mosque|temple|synagogue|hostel|student accommodation|co ?living|HMO|care home|nursing home|hospital|supermarket|food ?store|retail store|(?:industrial|commercial|employment|warehouse|business) units?|data cent(?:re|er)s?|(?:leisure|community|sports|health|medical|teaching|training) cent(?:re|er)|sports hall|library|clubhouse|theatre|laboratory";

/** Between "erection of" and "building", these show that it is a part, a small thing or an existing building. */
const NOT_A_WHOLE_BUILDING =
  "extensions?|extend\\w*|additions?|additional|outbuildings?|garages?|car ?ports?|sheds?|stores?|storage|storeroom|roofs?|roof ?top|dormers?|windows?|doors?|glaz\\w+|conservator\\w+|porch\\w*|fenc\\w+|walls?|gates?|canopy|shelters?|annexe?s?|ancillary|incidental|garden|summer ?house|gym|plant|sub ?station|temporary|kiosk|cabins?|marquee|pergola|mansard|lofts?|crossover|shopfront|balcon\\w+|decking|ramp|stair\\w*|lift|pods?|cycle|bicycle|bike|refuse|bins?|side|rear|front|infill|outrigger|existing|solar|flue|ducts?|signs?|lightwells?|patio|platform|enclosure|cubicle|portable|portakabin|portacabin|greenhouse|glasshouse|polytunnel|tank|pool|bridge|scaffold\\w*|hoarding|conver\\w+|alterations?|upwards?|telecom\\w*|within|above|at|serving|welfare|agricultural|stables?|barn|memorial|statue|monument|section";

const GAP = `(?:(?!\\b(?:${NOT_A_WHOLE_BUILDING})\\b)[^.;:]){0,110}?`;
const NEW_BUILDING = new RegExp(
  `\\b(?:erect(?:ion|ing)?|construct(?:ion|ing)?|(?<!re-)development of|re-?build(?:ing)?|(?<!new[- ])build|(?<!of )new[- ]?build|replace(?:d|ment) (?:with|by))\\b${GAP}\\b(?:(${HOMES})|${BUILDINGS})\\b(?! (?:extensions?|roof|entrance|facade|garage|store|office|gym|cinema|working|studio))`,
  "i",
);
/** "Two storey 3 bed dwelling with parking": some descriptions skip the verb. */
const STARTS_WITH_BUILDING = new RegExp(
  `^(?:(?:proposed|new|replacement|a|an|the|of|x|nos?|fully|pairs?|part|and|to|end|semi|self|contained|single|attached|detached|terraced?|residential|storeys?|bed(?:room)?(?:ed)?|\\d+\\w*|one|two|three|four|five|six|seven|eight|nine|ten)[ ,/-]+)*(?:${HOMES}|building|block)\\b`,
  "i",
);

const NEW_HOME = new RegExp(`^(?:(?:proposed|new|replacement|a|pair of|detached|attached|semi|end of|terraced?|\\d bed(?:room)?|\\w+ storey) )+(?:${HOMES})\\b(?! (?:extension|to|into))`, "i");
const NAMED_USE = /\b(?:dwellings|apartments|flats|residential (?:units|development)|student accommodation|mixed[ -]use|warehouse|industrial units)\b/i;

const WHOLE_BUILDING = "(?:buildings?|structures?|houses?|dwellings?|dwellinghouses?|bungalows?|blocks?|church|hall|school|public house|warehouses?|cinema|centre|property)";
const DEMOLITION = new RegExp(
  `\\bdemolition (?:and|of (?:the |all |an? |both )*(?:existing |vacant |former |derelict |redundant )*(?:[\\w-]+ ){0,5}?${WHOLE_BUILDING})\\b`,
  "i",
);
const REDEVELOPMENT = /\bre-?develop/i;
/** Signs that a large site is cleared first. */
const CLEARED_SITE =
  /\bre-?develop|\bsite clearance|\bnew buildings\b|\bdemolition of (?:the |all |both )*(?:existing |remaining )*(?:buildings?|structures?|gas ?holders?)\b/i;
/** "Demolition of garages and creation of 3 new houses", but not a flat in the garden shed. */
const HOMES_AFTER_DEMOLITION = /^(?!.*\b(?:outbuildings?|annexe?)\b).*\bdemolition\b/i;
const REBUILDS = /\b(?:erect|construct|re-?build|re-?develop|replace|provide|new)/i;
const KEEPS_BUILDING =
  /\bconver(?:sion|t)|\brefurbish|\bretention\b|\bretain|\badditional (?:storeys?|floors?)|\bupward|\broof ?top|\bpart(?:ial)? demolition|\bamalgamat|\breconfigur|\binternal alter/i;
const CHANGES_BUILDING = /\bextensions?\b|\bextend|\bchange of use/i;
const SMALL_DEMOLITION =
  /\b(?:garages?|outbuildings?|sheds?|chimneys?|walls?|extensions?|conservatory|porch|canopy|greenhouse|partial|part of|partially|internal|stores?|lean-?to|annexe?|toilets?|wc|conveniences?|bridge|kiosk|containers?|plant|tanks?|infills?)\b/i;

const AMENDMENT = /^.{0,80}?\b(?:(?:variation|vary|varying|removal|remove|amend) (?:of |to )?(?:planning )?conditions?|(?:non|minor)[ -]material|section 73|s\.?73)\b/i;
const PAPERWORK = /^.{0,60}\b(?:details (?:submitted )?pursuant to|discharge of) (?:planning )?conditions?\b|^test application/i;
const TEMPORARY = /\b(?:meanwhile use|temporary (?:planning|change|use|erection|building|structure|consent|period|siting)|for (?:a|up to) (?:temporary )?(?:period|\d+ (?:years|months)))\b/i;
/** Winter markets, storage yards and dog walking fields come with a lot of floor space on paper. */
const NO_BUILDING_WORK = /\btemporar|\bevents? (?:site|space|use|between)|\bfestival|\bwonderland|\bopen (?:air )?storage|\buse of (?:the |agricultural )*land\b|\bmezzanine/i;
const SHARED_HOUSE = /\bHMO\b|\bmultiple occupation\b/i;
const BIG_CHANGE =
  /\bchange of use|\bconver(?:sion|t)|\bextensions?\b|\bextend|\b(?:additional|new|extra) (?:storeys?|floors?)|\broof ?top|\bupward|\brefurbish|\bremodel|\bcreat|\bprovide|\buse of/i;

/** One line, without the dots of "2no." and "Nos." that would look like the end of a sentence. */
export function tidyDescription(text: string) {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/(\d ?|\b)no(s?)\.(?=\s?[\w(])/gi, "$1no$2 ")
    .replace(/(?<=[a-z\d])[-\u2010-\u2015](?=(?:storeys?|bed|bedroom|bedroomed|contained|terraced?|detached|living)\b)/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isNewBuilding({ form, description, homes, floors, workspace }: Proposal) {
  const hasFigures = homes > 0 || workspace >= REAL_BUILDING;
  const keepsBuilding = KEEPS_BUILDING.test(description) || CHANGES_BUILDING.test(description);
  const match = NEW_BUILDING.exec(description);
  if (match) return Boolean(match[1]) || hasFigures || (floors >= 2 && !keepsBuilding);
  if (!hasFigures) {
    // Many councils publish no figures at all, so the words have to be clear.
    return !keepsBuilding && (NEW_HOME.test(description) || (CLEARED_SITE.test(description) && NAMED_USE.test(description)));
  }

  const isLarge = homes >= LARGE_SITE.homes || workspace >= LARGE_SITE.workspace;
  const [cleared, kept] = [CLEARED_SITE, KEEPS_BUILDING].map((pattern) => description.search(pattern));
  // What comes first is the main thing: "redevelopment with retention of the facade" is a new building.
  if (isLarge && cleared >= 0 && (kept < 0 || cleared < kept)) return true;
  if (keepsBuilding) return false;
  return (
    homes >= LARGE_SITE.homes ||
    /^(?:Outline|Approval of reserved)/.test(form) ||
    REDEVELOPMENT.test(description) ||
    (REBUILDS.test(description) && (DEMOLITION.test(description) || (homes > 0 && HOMES_AFTER_DEMOLITION.test(description)))) ||
    (homes > 0 && STARTS_WITH_BUILDING.test(description))
  );
}

function isMajorConversion({ form, description, homes, homesBefore, workspace }: Proposal) {
  if (!/^Prior Approval: (?:Change of use|New dwelling)/.test(form) && !BIG_CHANGE.test(description)) return false;
  if (homes === 0 && NO_BUILDING_WORK.test(description)) return false;
  // Rooms in a shared house are often counted as homes.
  const extraHomes = SHARED_HOUSE.test(description) ? 0 : homes - homesBefore;
  return extraHomes >= MAJOR_CONVERSION.homes || workspace >= MAJOR_CONVERSION.workspace;
}

/** Null for everything that is not a whole building or a big change to one: windows, sheds, amendments. */
export function kindOf(proposal: Proposal): ProjectKind | null {
  const { form, description, homes } = proposal;
  if (AMENDMENT.test(description) || (PAPERWORK.test(description) && !/reserved matters/i.test(description))) return null;
  if (TEMPORARY.test(description) && homes < 10) return null;
  if (isNewBuilding(proposal)) return "new_building";
  if (isMajorConversion(proposal)) return "conversion";
  if (SMALL_DEMOLITION.test(description)) return null;
  if (form === "Prior Approval: Demolition of building") return "demolition";
  return description.slice(0, 120).search(DEMOLITION) >= 0 && !REBUILDS.test(description) && !KEEPS_BUILDING.test(description) && !CHANGES_BUILDING.test(description)
    ? "demolition"
    : null;
}
