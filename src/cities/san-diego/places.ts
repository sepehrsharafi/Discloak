import { boundsAround } from "@/lib/geo";
import { centerOf, findInLayer, quoted } from "../united-kingdom/arcgis";
import { CLOSE_ENOUGH, type Listed, placesFrom } from "../united-states/places";

/** The county's list covers all of its cities. */
const ADDRESSES = "https://gis-public.sandiegocounty.gov/arcgis/rest/services/sdep_warehouse/ADDRAPN/FeatureServer/0";
const COLUMNS = ["ADDRNMBR", "ADDRPDIR", "ADDRNAME", "ADDRSFX", "ADDRPOSTD", "ADDRJUR"] as const;
const SAN_DIEGO = "SD";

async function fetchListed(params: Record<string, string>): Promise<Listed[]> {
  type Row = Partial<Record<(typeof COLUMNS)[number], string | number | null>>;
  const found = await findInLayer<Row>(ADDRESSES, COLUMNS, { resultRecordCount: "1000", ...params });
  return found.flatMap(({ attributes: row, geometry }) => {
    const spot = centerOf(geometry);
    // Asking the server for one city only makes it ten times slower.
    if (!spot || !row.ADDRNMBR || !row.ADDRNAME || row.ADDRJUR !== SAN_DIEGO) return [];
    const street = [row.ADDRPDIR, row.ADDRNAME, row.ADDRSFX, row.ADDRPOSTD].filter(Boolean).join(" ");
    return [{ number: row.ADDRNMBR, street, ...spot }];
  });
}

export const { fetchPlaces, fetchPlaceAt } = placesFrom({
  city: "San Diego",
  find: async ({ houseNumber, names }) => {
    // The server is only quick with one name at a time, and with the name in front. A single letter is a street of
    // its own here: everything that starts with it would take ten seconds.
    const listed = names.map((name) =>
      fetchListed({ where: `ADDRNAME LIKE ${quoted(name.length === 1 ? name : `${name}%`)} AND ADDRNMBR=${houseNumber}` }),
    );
    return (await Promise.all(listed)).flat();
  },
  around: (point) => {
    const { west, south, east, north } = boundsAround(point, CLOSE_ENOUGH);
    return fetchListed({
      where: "1=1",
      geometry: [west, south, east, north].join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
    });
  },
});
