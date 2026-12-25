import type { ProjectKind } from "../types";
import type { Filing } from "./filings";

// A filing carries a list of official type names, mixing what is done with what
// it is done to: "Demolition", "Erection of a new structure", "Dwelling house".

const DEMOLITION = /^demolition/i;
const NEW_STRUCTURE = /^erection of a new structure/i;
const ALTERATION = /^(alterations|minor building alterations)/i;
const NEW_USE = /^change of use/i;
/** Fully described by taking something down and tidying up after it. */
const CLEARING = /^(demolition|earthworks|retaining walls|subdivision|stratum|tree)/i;

const HOUSE =
  /^(dwelling|(semi-)?(attached|detached) (dwelling|development)|dual occupancy|group home)/i;
const HOUSING =
  /^(residential flat building|shop top housing|multi[- ]dwelling|medium density|boarding house|co-living|build-to-rent|seniors|independent living|residential care|hostel|backpackers)/i;
const MIXED_USE = /^mixed use development/i;

const TEMPORARY = /^temporary/i;
/** Uses that come and go with a tenant. */
const TENANCY = /^(office|business premises|retail|shop\b|specialised retail|food and drink|restaurant|recreation facility \(indoor\)|commercial)/i;
/** Uses that fill a building. */
const OTHER_BUILDING =
  /^(hotel|tourist|serviced apartment|warehouse|industrial|general industry|light industry|high technology|data|(self )?storage|child ?care|centre.based|early education|education|school|tertiary|hospital|health|medical|public administration|community facility|place of public worship|function centre|entertainment|registered club|pub\b|service station|vehicle|car park|depot|transport depot|hardware|garden centre)/i;

/** In Australian dollars. From here on the work changes the building, not just one shop or floor. */
const LARGE = 10_000_000;
const LARGE_NEW_USE = 5_000_000;
/** New homes cost at least this much each. On extensions, "new homes" is often the number already there. */
const COST_OF_A_HOME = 150_000;

type Described = Pick<Filing, "types" | "homes" | "cost">;

const some = (types: string[], ...patterns: RegExp[]) =>
  types.some((type) => patterns.some((pattern) => pattern.test(type)));

/** Work on a building that is already there. Land can change its use too, but then a new structure follows. */
const isAlteration = ({ types }: Pick<Filing, "types">) =>
  some(types, ALTERATION) || (some(types, NEW_USE) && !some(types, NEW_STRUCTURE));

const isClearing = ({ types }: Pick<Filing, "types">) => types.every((type) => CLEARING.test(type));

/** Whether an occupation certificate is for the building, not for a shop in it or the ground below. */
export const isForBuilding = (certificate: Pick<Filing, "types">) =>
  !isAlteration(certificate) && !isClearing(certificate);

/** Null for everything that is not a whole building or a big change to one. */
export function kindOf({ types, homes, cost }: Described): ProjectKind | null {
  const newHomes = homes ?? 0;

  if (isAlteration({ types })) {
    const large =
      (newHomes >= 3 && cost >= newHomes * COST_OF_A_HOME) ||
      (some(types, NEW_USE) && !some(types, TENANCY) && cost >= LARGE_NEW_USE) ||
      (some(types, NEW_STRUCTURE) && cost >= LARGE);
    return large ? "conversion" : null;
  }
  const isDemolition = some(types, DEMOLITION) && isClearing({ types });
  if (isDemolition && newHomes === 0) return "demolition";
  if (cost < COST_OF_A_HOME) return null;
  // Clearing a site for new homes is sometimes filed as nothing but a demolition.
  if (isDemolition || some(types, HOUSING, MIXED_USE)) return "new_building";
  if (some(types, OTHER_BUILDING, TENANCY)) {
    if (cost >= LARGE && some(types, NEW_STRUCTURE, DEMOLITION)) return "new_building";
    if (some(types, NEW_STRUCTURE) && !some(types, TEMPORARY)) return "new_building";
  }
  // A house filing that adds no home is for something in the garden.
  return some(types, HOUSE) && homes !== 0 ? "new_building" : null;
}

/** A house or two, rather than flats or a workplace. */
export const isHouse = ({ types, homes }: Described) =>
  (homes ?? 0) <= 2 && !some(types, HOUSING, MIXED_USE, OTHER_BUILDING, TENANCY);
