import type { LatLon, LinkedBuilding, LinkedBuildings } from "../types";
import { addressOfLine, buildingAddress } from "./addresses";
import { inBatches } from "@/lib/in-turns";
import { boroughOf, lotIdFromNumber, lotIdFromParts, splitLotId } from "./lots";
import { classifyOwner, hasNoOwner, isCompanyName, joinBrokenLine, namesOwnerOnly, recordedOwner } from "./owners";
import { datasets, fetchRows, IDS_AT_ONCE, quoted, tablePage } from "./socrata";
import { normalizeOfficeStreet } from "./streets";

type Registration = {
  registrationid: string;
  boroid: string;
  block?: string;
  lot?: string;
  housenumber?: string;
  streetname?: string;
};

export type OfficeRow = {
  registrationid: string;
  corporationname?: string;
  businesshousenumber?: string;
  businessstreetname?: string;
  businesszip?: string;
};

type LotRow = { bbl: string; address?: string; latitude?: string; longitude?: string };

const IS_OWNER = "type='CorporateOwner'";
const list = (ids: string[]) => ids.map(quoted).join(",");

/** Compares equal for one office, however its street was typed. */
export function officeKey(row: OfficeRow) {
  const { businesshousenumber: number, businessstreetname: street, businesszip: zip } = row;
  if (!number || !street || !zip) return null;
  return [number.trim().toUpperCase(), normalizeOfficeStreet(street, number.trim()), zip.trim()].join("|");
}

/** One building per lot, without the lot that was searched. */
export function uniqueLots<Building extends { lotId: string }>(buildings: Building[], searchedLotId: string) {
  const byLot = new Map(buildings.map((building) => [building.lotId, building]));
  byLot.delete(searchedLotId);
  return [...byLot.values()];
}

function locationOf(row: LotRow): LatLon | null {
  const location = { lat: Number(row.latitude), lon: Number(row.longitude) };
  return location.lat && location.lon ? location : null;
}

async function registrationsOfLot(lotId: string) {
  const { borough, block, lot } = splitLotId(lotId);
  return fetchRows<{ registrationid: string }>(datasets.registrations, {
    select: "registrationid",
    where: `boroid=${quoted(borough)} and block=${quoted(block)} and lot=${quoted(lot)}`,
  });
}

/** Every registration that gives the same office as this one. */
export async function registrationsAtOffice(office: OfficeRow) {
  const key = officeKey(office);
  if (!key) return [];
  // The street is spelled in too many ways to ask for, so it is compared here.
  const rows = await fetchRows<OfficeRow>(datasets.registrationContacts, {
    select: "registrationid,businesshousenumber,businessstreetname,businesszip",
    where: `${IS_OWNER} and businesshousenumber=${quoted(office.businesshousenumber!)} and businesszip=${quoted(office.businesszip!)}`,
  });
  return [...new Set(rows.filter((row) => officeKey(row) === key).map((row) => row.registrationid))];
}

async function buildingsOf(registrationIds: string[], searchedLotId: string): Promise<LinkedBuilding[]> {
  const registrations = await inBatches(registrationIds, IDS_AT_ONCE, (batch) =>
    fetchRows<Registration>(datasets.registrations, {
      select: "registrationid,boroid,block,lot,housenumber,streetname",
      where: `registrationid in (${list(batch)})`,
    }),
  );
  const buildings = uniqueLots(
    registrations.flatMap((row) => {
      const lotId = lotIdFromParts(row.boroid, row.block, row.lot);
      return lotId ? [{ lotId, district: boroughOf(lotId), address: buildingAddress(row.housenumber, row.streetname ?? "") }] : [];
    }),
    searchedLotId,
  );
  const lots = await inBatches(
    buildings.map((building) => building.lotId),
    IDS_AT_ONCE,
    (batch) => fetchRows<LotRow>(datasets.lots, { select: "bbl,latitude,longitude", where: `bbl in (${batch.join(",")})` }),
  );
  const locations = new Map(lots.map((row) => [lotIdFromNumber(row.bbl), locationOf(row)]));
  return buildings.flatMap((building) => {
    const location = locations.get(building.lotId);
    return location ? [{ ...building, ...location }] : [];
  });
}

async function linkedByOffice(lotId: string): Promise<LinkedBuildings | null> {
  const ids = [...new Set((await registrationsOfLot(lotId)).map((row) => row.registrationid))];
  if (ids.length === 0) return null;
  const where = `${IS_OWNER} and registrationid in (${list(ids)})`;
  const owners = await fetchRows<OfficeRow>(datasets.registrationContacts, {
    select: "registrationid,corporationname,businesshousenumber,businessstreetname,businesszip",
    where,
  });
  const offices = new Map(owners.map((row) => [officeKey(row), row]));
  const linked = (await Promise.all([...offices.values()].map(registrationsAtOffice))).flat();
  const buildings = await buildingsOf([...new Set(linked)], lotId);
  if (buildings.length === 0) return null;
  // The office may be somebody's home, and the owner may be recorded as a person. Neither is linked to.
  const named = owners.every((row) => isCompanyName(row.corporationname ?? ""));
  const columns = ["registrationid", "type", ...(named ? ["corporationname"] : [])];
  return { reason: "same_office", buildings, sourceUrl: tablePage(datasets.registrationContacts, columns, where) };
}

async function linkedByOwnerName(lotId: string, recorded: string): Promise<LinkedBuildings> {
  const where = `ownername=${quoted(recorded)}`;
  const rows = await fetchRows<LotRow>(datasets.lots, { select: "bbl,address,latitude,longitude", where });
  const buildings = rows.flatMap((row) => {
    const id = lotIdFromNumber(row.bbl);
    const location = locationOf(row);
    return id && location && row.address ? [{ lotId: id, district: boroughOf(id), address: addressOfLine(row.address), ...location }] : [];
  });
  return {
    reason: "same_owner_name",
    buildings: uniqueLots(buildings, lotId),
    // A record such as "MAIN ST CORP C/O JANE DOE" must not end up in a link.
    sourceUrl: tablePage(datasets.lots, ["bbl", "address"], namesOwnerOnly(joinBrokenLine(recorded)) ? where : `bbl=${lotId}`),
  };
}

/** Other buildings linked to a lot's owner. Private and unknown owners get no answer at all. */
export async function fetchLinkedBuildings(lotId: string): Promise<LinkedBuildings | null> {
  const recorded = await recordedOwner(lotId);
  if (recorded === undefined || hasNoOwner(recorded) || classifyOwner(joinBrokenLine(recorded)) === "private") return null;
  return (await linkedByOffice(lotId)) ?? linkedByOwnerName(lotId, recorded);
}
