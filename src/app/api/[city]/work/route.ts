import { distances } from "@/features/explore/view-state";
import { cityLookup, readLocation } from "../lookup";

/** The interface narrows the answer down to the distance in view. */
const WIDEST = distances.at(-1)!;

export const GET = cityLookup(readLocation, (source, near) => source.workWindows?.(near, WIDEST));
