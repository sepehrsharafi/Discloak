import { distanceBetween } from "@/lib/geo";
import type { City, LatLon, Place } from "../types";
import { housesAt, searchStreets, type Spot } from "../shared/photon";
import { completePostcode, lookUpPostcodes, nearestPostcodes, type Postcode } from "./postcodes";

/** A click farther than this from any address was not meant for one. */
const CLOSE_ENOUGH = 60;
const MOST_RESULTS = 8;

export type Labeled = LatLon & { label: string };

type Options = {
  bounds: City["bounds"];
  /** What people call this part of the city, or undefined when the postcode lies outside. */
  districtOf: (postcode: Postcode) => string | undefined;
  /** Addresses from the city's own records, which fill gaps in OpenStreetMap. */
  records?: {
    search: (number: string, street: string) => Promise<Labeled[]>;
    around: (point: LatLon, radius: number) => Promise<Labeled[]>;
  };
};

const POSTCODE_START = /^[A-Z]{1,2}\d[A-Z\d]?(?: ?\d[A-Z]{0,2})?$/i;
const STARTS_WITH_NUMBER = /^(\d+[A-Z]?(?: ?[-–] ?\d+[A-Z]?)?)[ ,]+(\D.*)$/i;

const SHORT_FORMS: Record<string, string> = {
  rd: "road", st: "street", ave: "avenue", av: "avenue", ln: "lane", sq: "square", pl: "place", dr: "drive",
  ct: "court", cl: "close", cres: "crescent", gdns: "gardens", ter: "terrace",
};

/** "56 – 58 King's Rd" becomes "56-58 kings road", to compare what people type with what is on record. */
export const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/ ?[-–] ?/g, "-")
    .replace(/(?<=\w )[a-z]+$/, (word) => SHORT_FORMS[word] ?? word);

/** Address search guesses freely. The street has to contain the first word that was typed. */
export function isMeant(street: string, typed: string) {
  const [first] = plain(typed).split(" ");
  return plain(street).split(" ").some((word) => word.startsWith(first));
}

const labeled = ({ number, street, lat, lon }: Spot): Labeled => ({ label: number ? `${number} ${street}` : street, lat, lon });

/** One source may be down as long as another one has the answer. */
async function fromAny(sources: Promise<Labeled[]>[]) {
  const answers = await Promise.allSettled(sources);
  const found = answers.flatMap((answer) => (answer.status === "fulfilled" ? answer.value : []));
  const failed = answers.find((answer) => answer.status === "rejected");
  if (found.length === 0 && failed) throw failed.reason;
  return found;
}

/** Search and clicks for one British city: street addresses and postcodes. */
export function placeFinder({ bounds, districtOf, records }: Options) {
  /** Adds the district, and drops what lies outside the city or shows up twice. */
  async function toPlaces(found: Labeled[]) {
    if (found.length === 0) return [];
    const postcodes = await nearestPostcodes(found, 1000);
    const places = new Map<string, Place>();
    found.forEach(({ label, lat, lon }, index) => {
      const nearest = postcodes[index];
      const district = nearest && districtOf(nearest);
      const key = plain(`${label}, ${district}`);
      if (district && !places.has(key)) places.set(key, { label, district, lat, lon });
    });
    return [...places.values()];
  }

  async function searchPostcodes(start: string): Promise<Place[]> {
    // The service ignores spaces and would read "BS1 4" as BS14. A letter behind it settles that.
    const clear = start.toUpperCase().replace(/(?<= \d)$/, "A");
    const found = await lookUpPostcodes(await completePostcode(clear));
    return [...found.values()].flatMap((postcode) => {
      const { postcode: label, latitude: lat, longitude: lon } = postcode;
      const district = districtOf(postcode);
      return district && lat && lon ? [{ label, district, lat, lon }] : [];
    });
  }

  async function searchAddresses(text: string): Promise<Labeled[]> {
    const [, number, typedStreet = text] = text.match(STARTS_WITH_NUMBER) ?? [];
    const street = plain(typedStreet.split(",")[0].trim());
    const spots = searchStreets(text, bounds).then((found) => found.filter((spot) => isMeant(spot.street, street)));
    const streets = async () => (await spots).filter((spot) => !spot.number).map(labeled);
    if (!number) return streets();

    // "221" also stands for 221B and 221-223.
    const sameNumber = new RegExp(`^${plain(number)}(?:[a-z]|-.*)?$`);
    const houses = spots.then((found) =>
      found.filter((spot) => spot.number && sameNumber.test(plain(spot.number))).map(labeled),
    );
    const addresses = await fromAny([houses, ...(records ? [records.search(number, street)] : [])]);
    // Better the street than nothing when nobody has recorded the number.
    if (addresses.length === 0) return streets();
    const asTyped = ({ label }: Labeled) => Number(plain(label).startsWith(`${plain(number)} ${street}`));
    return addresses.toSorted((a, b) => asTyped(b) - asTyped(a));
  }

  return {
    async searchPlaces(query: string): Promise<Place[]> {
      const text = query.trim().replace(/\s+/g, " ");
      if (POSTCODE_START.test(text)) return searchPostcodes(text);
      return (await toPlaces(await searchAddresses(text))).slice(0, MOST_RESULTS);
    },

    /** The nearest address, or the postcode where no address is known. */
    async placeAt(point: LatLon): Promise<Place | null> {
      const [[postcode], houses] = await Promise.all([
        nearestPostcodes([point], 1000),
        fromAny([
          housesAt(point, CLOSE_ENOUGH).then((spots) => spots.map(labeled)),
          ...(records ? [records.around(point, CLOSE_ENOUGH)] : []),
        ]),
      ]);
      const district = postcode && districtOf(postcode);
      if (!district) return null;

      const { postcode: label, latitude: lat, longitude: lon } = postcode;
      const choices = houses.length > 0 || !lat || !lon ? houses : [{ label, lat, lon }];
      const [nearest] = choices
        .map((place) => ({ place, distance: distanceBetween(point, place) }))
        .filter(({ distance }) => distance <= CLOSE_ENOUGH)
        .sort((a, b) => a.distance - b.distance);
      return nearest ? { ...nearest.place, district } : null;
    },
  };
}
