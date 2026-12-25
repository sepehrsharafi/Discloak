import type { PhotoYear } from "../types";

const DRAWN = "bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=jpg&f=image";

/** Photos that lie ready as tiles. ArcGIS puts y before x. */
export const tiled = (year: number, service: string, maxZoom: number, label = String(year)): PhotoYear => ({
  label, year, tileUrl: `${service}/tile/{z}/{y}/{x}`, maxZoom,
});

/** Photos that a server fits to the map while you wait. Beyond their real sharpness there is no point in asking it. */
export const drawn = (year: number, service: string, maxZoom: number): PhotoYear => ({
  label: String(year), year, tileUrl: `${service}/${service.endsWith("ImageServer") ? "exportImage" : "export"}?${DRAWN}`, maxZoom,
});
