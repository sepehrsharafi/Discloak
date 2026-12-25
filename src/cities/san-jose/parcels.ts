import type { LatLon } from "../types";
import { centerOf, downloadLayer, findInLayer, quoted } from "../united-kingdom/arcgis";
import type { Listed } from "../united-states/places";

/** Every property of Santa Clara County. The city's own list of addresses is closed to visitors from abroad. */
const PARCELS = "https://services2.arcgis.com/tcv2cMrq63AgvbHF/arcgis/rest/services/Parcels_Public_View/FeatureServer/0";
const PARCELS_AT_ONCE = 100;

type Row = { APN: string | null; Situs_Address_Full: string | null };

/** "200 E SANTA CLARA ST SAN JOSE CA 95113" */
const ADDRESS = /^(\d+)[A-Z]? (\S.*?) SAN JOSE CA\b/;

export async function findParcels(params: Record<string, string>): Promise<Listed[]> {
  const found = await findInLayer<Row>(PARCELS, ["APN", "Situs_Address_Full"], { resultRecordCount: "300", ...params });
  return found.flatMap(({ attributes: { APN, Situs_Address_Full: line }, geometry }) => {
    const [, number, street] = line?.match(ADDRESS) ?? [];
    const spot = centerOf(geometry);
    return spot && number ? [{ number, street, lotId: APN ?? undefined, ...spot }] : [];
  });
}

/** Where these properties are, by their number. */
export async function locateParcels(numbers: string[]) {
  const wanted = [...new Set(numbers)].filter((number) => /^\d{8}$/.test(number));
  const spots = new Map<string, LatLon>();
  for (let start = 0; start < wanted.length; start += PARCELS_AT_ONCE) {
    const some = wanted.slice(start, start + PARCELS_AT_ONCE);
    const found = await downloadLayer<Row>(PARCELS, {
      where: `APN IN (${some.map(quoted).join(",")})`,
      outFields: ["APN"],
      shapes: true,
      rowId: "OBJECTID_1",
    });
    for (const { attributes, geometry } of found) {
      const spot = centerOf(geometry);
      if (attributes.APN && spot) spots.set(attributes.APN, spot);
    }
  }
  return spots;
}
