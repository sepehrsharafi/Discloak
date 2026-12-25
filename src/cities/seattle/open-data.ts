import { openDataPortal } from "../canada-west/soda";

export const seattle = openDataPortal("data.seattle.gov");

export const datasets = { permits: "76t5-zqzr", landUse: "ht3q-kdvx" } as const;

export const ADDRESSES = "https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/TRANSPO_MAFDAP_PV/FeatureServer/0";
