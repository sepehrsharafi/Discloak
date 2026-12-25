import type { LatLon } from "../types";
import { siteAddress } from "./addresses";
import { centerOf, findInLayer, quoted } from "./arcgis";
import { plain, type Labeled } from "./places";

/** The addresses of a council's planning applications, which fill gaps in OpenStreetMap. */
export function addressesIn(layer: string, field: string) {
  async function find(params: Record<string, string>) {
    const features = await findInLayer<Record<string, string | null>>(layer, [field], params);
    return features.flatMap(({ attributes, geometry }): Labeled[] => {
      const point = centerOf(geometry);
      const label = siteAddress({ site_name: attributes[field] });
      // Without a number it is a building or a piece of land, not an address.
      return point && /^\d/.test(label) ? [{ label, ...point }] : [];
    });
  }

  return {
    async search(number: string, street: string) {
      // The rest of the street is compared afterwards, where "St" and "Street" are the same.
      const [first] = street.split(" ");
      const start = `${number} ${first}`.toUpperCase().replace(/[%_]/g, "");
      const found = await find({ where: `UPPER(${field}) LIKE ${quoted(`${start}%`)}` });
      return found.filter(({ label }) => plain(label).startsWith(plain(`${number} ${street}`)));
    },
    around: ({ lat, lon }: LatLon, radius: number) =>
      find({
        geometry: `${lon},${lat}`,
        geometryType: "esriGeometryPoint",
        inSR: "4326",
        distance: String(radius),
        units: "esriSRUnit_Meter",
      }),
  };
}
