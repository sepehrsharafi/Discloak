import type { LinkedBuildings, Owner } from "../types";
import { centerOf, downloadLayer, findInLayer, quoted } from "../united-kingdom/arcgis";
import { linkedByName, ownerFrom } from "../united-states/owners";
import { PROPERTIES } from "./open-data";

/** The county's folio number has 13 digits. Permits lose the zero in front. */
export const lotIdOf = (folio?: number | string | null) => {
  const digits = String(folio ?? "").replace(/\D/g, "");
  return digits.length === 12 || digits.length === 13 ? digits.padStart(13, "0") : undefined;
};

const PROPERTY_SEARCH = "https://apps.miamidadepa.gov/PropertySearch/#/";

/** As recorded. It may name a person, so it must stay on the server. */
async function recordedOwner(lotId: string) {
  if (lotIdOf(lotId) !== lotId) return undefined;
  const [property] = await findInLayer<{ TRUE_OWNER1?: string }>(PROPERTIES, ["TRUE_OWNER1"], {
    where: `FOLIO=${quoted(lotId)}`,
    returnGeometry: "false",
  });
  return property && (property.attributes.TRUE_OWNER1 ?? "");
}

export async function fetchOwner(lotId: string): Promise<Owner | null> {
  const recorded = await recordedOwner(lotId);
  return recorded === undefined ? null : ownerFrom(recorded, lotId, `${PROPERTY_SEARCH}?folio=${lotId}`);
}

export async function fetchLinkedBuildings(lotId: string): Promise<LinkedBuildings | null> {
  const recorded = await recordedOwner(lotId);
  if (recorded === undefined) return null;
  return linkedByName(recorded, lotId, PROPERTY_SEARCH, async (name) => {
    type Row = { FOLIO: string; TRUE_SITE_ADDR_NO_UNIT: string | null };
    const properties = await downloadLayer<Row>(PROPERTIES, {
      where: `TRUE_OWNER1=${quoted(name)} AND TRUE_SITE_CITY='Miami'`,
      outFields: ["FOLIO", "TRUE_SITE_ADDR_NO_UNIT"],
      shapes: true,
    });
    return properties.map(({ attributes, geometry }) => ({
      lotId: attributes.FOLIO,
      line: attributes.TRUE_SITE_ADDR_NO_UNIT,
      district: "Miami",
      lat: NaN,
      lon: NaN,
      ...centerOf(geometry),
    }));
  });
}
