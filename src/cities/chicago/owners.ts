import type { LinkedBuildings, Owner } from "../types";
import { fetchInBatches } from "../new-york/socrata";
import { linkedByName, ownerFrom } from "../united-states/owners";
import { cookCounty, datasets, text } from "./open-data";

/** The county's number for a piece of land has 14 digits. Permits leave out the last four when they are zeros. */
export const lotIdOf = (pin = "") => {
  const digits = pin.replace(/\D/g, "");
  return digits.length === 14 ? digits : digits.length === 10 ? `${digits}0000` : undefined;
};

const PARCELS_PER_REQUEST = 400;
/** One year only: an entry of an earlier year can name a person who has sold since. */
const parcelPage = (lotId: string, year: number) =>
  cookCounty.recordPage(datasets.parcels, ["pin", "year", "prop_address_full", "owner_address_name"], { column: "row_id", value: `${lotId}${year}` });

/** The newest entry. It may name a person, so it must stay on the server. */
export async function recordedOwner(lotId: string) {
  if (lotIdOf(lotId) !== lotId) return undefined;
  const [parcel] = await cookCounty.fetchRows<{ owner_address_name?: string; year: string }>(datasets.parcels, {
    select: "owner_address_name,year",
    where: `pin=${text(lotId)}`,
    order: "year DESC",
    limit: 1,
  });
  return parcel && { name: parcel.owner_address_name ?? "", year: Number(parcel.year) };
}

export async function fetchOwner(lotId: string): Promise<Owner | null> {
  const recorded = await recordedOwner(lotId);
  return recorded ? ownerFrom(recorded.name, lotId, parcelPage(lotId, recorded.year)) : null;
}

export async function fetchLinkedBuildings(lotId: string): Promise<LinkedBuildings | null> {
  const recorded = await recordedOwner(lotId);
  if (!recorded) return null;
  return linkedByName(recorded.name, lotId, `https://datacatalog.cookcountyil.gov/d/${datasets.parcels}`, async (name) => {
    const parcels = await cookCounty.fetchAllRows<{ pin: string; prop_address_full?: string }>(datasets.parcels, {
      select: "pin,prop_address_full",
      where: `owner_address_name=${text(name)} and prop_address_city_name='CHICAGO' and year=${recorded.year}`,
    });
    const spots = await fetchInBatches(
      parcels.map(({ pin }) => pin),
      (batch) =>
        cookCounty.fetchRows<{ pin: string; lat?: string; lon?: string }>(
          datasets.parcelSpots,
          { select: "pin,lat,lon", where: `pin in (${batch.map(text).join(",")})`, limit: PARCELS_PER_REQUEST },
          30_000,
        ),
      PARCELS_PER_REQUEST,
    );
    const spotOf = new Map(spots.map((spot) => [spot.pin, spot]));
    return parcels.map(({ pin, prop_address_full }) => ({
      lotId: pin,
      line: prop_address_full,
      district: "Chicago",
      lat: Number(spotOf.get(pin)?.lat),
      lon: Number(spotOf.get(pin)?.lon),
    }));
  });
}
