import { properAddress } from "../canada-west/addresses";
import type { LatLon } from "../types";

/** A row of the city's list of property addresses: "453", "W 12TH AV". */
export type AddressRow = {
  civic_number: string;
  std_street: string;
  geo_local_area: string | null;
  geo_point_2d: LatLon;
};

const SIDES: Record<string, string> = { W: "West", E: "East", N: "North", S: "South" };

/** "3646 NORMANDY DRIVE #3, Vancouver, BC V5M 2G3" is building 3 at 3646 Normandy Drive. */
const streetLine = (address: string) => address.split(",")[0].replace(/\s*#.*$/, "").trim();

/** "453 W 12TH AV" becomes "453 West 12th Avenue". */
export const vancouverAddress = (address: string) =>
  properAddress(streetLine(address)).replace(
    /^(\S+) ([WENS]) /i,
    (_, houseNumber: string, side: string) => `${houseNumber} ${SIDES[side.toUpperCase()]} `,
  );

/** The same for every spelling of an address, to compare records. */
export const baseAddress = (address: string) => vancouverAddress(address).toUpperCase();
