import { locateAddress } from "../canada-west/locator";
import { placesInLayer } from "../united-states/address-layer";
import { addressLayers } from "../united-states/address-layers";
import { type Listed, placesFrom } from "../united-states/places";

export const LOCATOR = "https://mapdata.lasvegasnevada.gov/clvgis/rest/services/LASVEGAS_Address_Locator/GeocodeServer";
/** Out of 100. Half-typed streets score low, and whatever does not fit the words is left out later. */
const HALF_TYPED = 60;

/** The county's list takes ten seconds to find an address, but is quick with a click. The city's locator is the opposite. */
export const { fetchPlaceAt } = placesInLayer(addressLayers["las-vegas"]);

export const { fetchPlaces } = placesFrom({
  city: "Las Vegas",
  find: async ({ houseNumber, names }) => {
    const found = await locateAddress(LOCATOR, `${houseNumber} ${names[0]}`, HALF_TYPED);
    return found.flatMap(({ address, lat, lon }): Listed[] => {
      const [, number, street] = address.match(/^(\d+) (\S.*)$/) ?? [];
      return Number(number) === houseNumber ? [{ number, street, lat, lon }] : [];
    });
  },
  around: async () => [],
});
