import type { LinkedBuildings, Owner } from "../types";
import { centerOf, downloadLayer, findInLayer, quoted, recordPage } from "../united-kingdom/arcgis";
import { linkedByName, ownerFrom } from "../united-states/owners";
import { lotIdOf, PROPERTIES, recordedLot } from "./open-data";

const COLUMNS = ["SSL", "OWNERNAME", "PREMISEADD"] as const;
type Row = Record<(typeof COLUMNS)[number], string | null>;

/** As recorded. It may name a person, so it must stay on the server. */
async function recordedOwner(lotId: string) {
  const lot = recordedLot(lotId);
  if (!lot) return undefined;
  const [property] = await findInLayer<Row>(PROPERTIES, COLUMNS, { where: `SSL=${quoted(lot)}`, returnGeometry: "false" });
  return property && { lot, name: property.attributes.OWNERNAME ?? "" };
}

export async function fetchOwner(lotId: string): Promise<Owner | null> {
  const recorded = await recordedOwner(lotId);
  return recorded ? ownerFrom(recorded.name, lotId, recordPage(PROPERTIES, `SSL=${quoted(recorded.lot)}`, COLUMNS)) : null;
}

export async function fetchLinkedBuildings(lotId: string): Promise<LinkedBuildings | null> {
  const recorded = await recordedOwner(lotId);
  if (!recorded) return null;
  return linkedByName(recorded.name, lotId, "https://opendata.dc.gov/datasets/common-ownership-lots", async (name) => {
    const lots = await downloadLayer<Row>(PROPERTIES, { where: `OWNERNAME=${quoted(name)}`, outFields: COLUMNS, shapes: true });
    return lots.map(({ attributes, geometry }) => ({
      lotId: lotIdOf(attributes.SSL) ?? "",
      // "2347 HUNTER PL SE WASHINGTON DC 20020"
      line: attributes.PREMISEADD?.replace(/\s+WASHINGTON\b.*$/, ""),
      district: "Washington",
      lat: NaN,
      lon: NaN,
      ...centerOf(geometry),
    }));
  });
}
