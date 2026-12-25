import type { City, CitySource, LatLon, Place } from "@/cities/types";
import { projectPlaces } from "@/cities/project-store";
import { distanceBetween } from "@/lib/geo";
import { findElsewhere } from "./second-source";
import { findStreets, type Guess, type StreetIndex } from "./street-index";
import { streetsOf } from "./street-store";
import { nameKey, nameKeyWithoutDirection, readTyped } from "./street-words";

const MOST_RESULTS = 8;
const MOST_STREETS = 5;
/** Above this, a name has a typing mistake in it, or something else behind it. */
const AS_TYPED = 0.55;
/** How many streets are worth asking other sources about, and how much worse than the best they may fit. A full name leaves no doubt. */
const WORTH_ASKING = 2;
const AS_GOOD = 0.1;

/** Milliseconds. Some cities take half a minute on a bad day, and there is always the next step. */
const PATIENCE = 3_000;
/** After this long, the next source starts too, and whoever finds the house first wins. */
const HEAD_START = 1_000;

type NumberedGuess = Guess & { number?: string };

const isHouse = ({ label, isStreet }: Place) => !isStreet && /^\d/.test(label);
const streetPlace = ({ street: { name, district, lat, lon } }: Guess): Place => ({ label: name, district, lat, lon, isStreet: true });

/** A building can go by its name. Without a lot it is a street or a postcode. */
const asPlaces = (places: Place[]) => places.map((place): Place => (isHouse(place) || place.lotId ? place : { ...place, isStreet: true }));

/** Two sources may put the same address a few steps apart. */
const SAME_PLACE = 300;

function unique(places: Place[]) {
  const kept: Place[] = [];
  for (const place of places) {
    const known = kept.some(
      (other) =>
        nameKey(other.label) === nameKey(place.label) &&
        (other.district === place.district || distanceBetween(other, place) < SAME_PLACE),
    );
    if (!known) kept.push(place);
  }
  return kept;
}

function guessStreets(index: StreetIndex | null, query: string): NumberedGuess[] {
  if (!index) return [];
  return readTyped(query)
    .flatMap(({ number, street }) => findStreets(index, street, MOST_STREETS).map((guess) => ({ ...guess, number })))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, MOST_STREETS);
}

/**
 * Whether a house is on one of the streets that were meant. Cities guess
 * freely, and "15 Castle Gate" is no answer to "15 Castle Boulevard". They
 * also disagree on whether a street has a direction in its name.
 */
function isOnStreet({ label }: Place, query: string, guesses: Guess[], { names }: StreetIndex) {
  const [{ street = label } = {}] = readTyped(label);
  const key = nameKey(street);
  // A new street may not be on the map yet.
  if (readTyped(query).some((typed) => nameKey(typed.street) === key)) return true;
  if (guesses.some((guess) => nameKey(guess.street.name) === key)) return true;
  return !names.has(key) && guesses.some((guess) => nameKeyWithoutDirection(guess.street.name) === nameKeyWithoutDirection(street));
}

const byName = (guesses: NumberedGuess[]) => [...new Map(guesses.map((guess) => [guess.street.name, guess])).values()];

const pause = (milliseconds: number) => new Promise<undefined>((resolve) => setTimeout(resolve, milliseconds));

/** Gives up waiting, but not on the answer: it still ends up in the cache, for whoever asks next. */
function inTime(question: Promise<Place[]>) {
  let timer: ReturnType<typeof setTimeout>;
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("The address search took too long")), PATIENCE);
  });
  return Promise.race([question, tooLate]).finally(() => clearTimeout(timer));
}

/** The first answer that has what was looked for, or else all of them. */
function firstWith(isWanted: (place: Place) => boolean, answers: Promise<Place[]>[]) {
  return new Promise<Place[]>((resolve) => {
    for (const answer of answers) void answer.then((places) => places.some(isWanted) && resolve(places));
    void Promise.all(answers).then((all) => resolve(all.flat()));
  });
}

/** What people call the part of town around a point: the same as the closest street does. */
function districtAt({ streets }: StreetIndex, point: LatLon) {
  const narrower = Math.cos((point.lat * Math.PI) / 180);
  let [closest, least] = [streets[0], Infinity];
  for (const street of streets) {
    const distance = (street.lat - point.lat) ** 2 + ((street.lon - point.lon) * narrower) ** 2;
    if (distance < least) [closest, least] = [street, distance];
  }
  return closest.district;
}

const loadStreets = (city: City) =>
  streetsOf(city.id).catch((error) => {
    // Without the streets, it is as good as the city's own search.
    console.error(error);
    return null;
  });

/** Only the streets, from memory. They show within a moment, while `searchAddresses` still looks for the house. */
export const suggestStreets = async (city: City, query: string) => unique(guessStreets(await loadStreets(city), query).map(streetPlace));

/** Everything that comes back in time. */
async function fromAll(questions: Promise<Place[]>[]) {
  const answers = await Promise.allSettled(questions.map(inTime));
  return answers.flatMap((answer) => (answer.status === "fulfilled" ? answer.value : []));
}

/**
 * Finds an address in four steps, from the best answer to the last resort, so
 * that no real street ever ends in "nothing found":
 *
 * 1. The city's own list, with what was typed, and the addresses of our projects.
 * 2. The same list, with the name of the street put right.
 * 3. Another source, because every list has gaps.
 * 4. The street itself.
 */
export async function searchAddresses(city: City, source: CitySource, query: string): Promise<Place[]> {
  const index = await loadStreets(city);
  const guesses = guessStreets(index, query);
  const likely = guesses.filter(({ number, cost }) => number && cost <= guesses[0].cost + (guesses[0].cost === 0 ? 0 : AS_GOOD));
  const houses = byName(likely).slice(0, WORTH_ASKING);
  const isMeant = (place: Place) => isHouse(place) && (likely.length === 0 || isOnStreet(place, query, likely, index!));
  const askAgain = () => houses.map(({ number, street }) => source.searchPlaces(`${number} ${street.name}`));
  const askOthers = () =>
    fromAll(
      houses
        // Half a name would only send them looking for the wrong street.
        .filter(({ complete }) => complete)
        .map(async ({ number, street }) => {
          const found = await findElsewhere(city, number!, street);
          return found.map((house) => ({ ...house, district: districtAt(index!, house) }));
        }),
    );

  // A name that no street has can be put right without waiting for the first answer.
  const isMistyped = houses.length > 0 && guesses[0].cost > AS_TYPED;
  const asTyped = source.searchPlaces(query);
  // Without a street to fall back on, only the city can help, however long that takes.
  if (guesses.length === 0) return unique(asPlaces(await asTyped)).slice(0, MOST_RESULTS);
  const cityAnswer = fromAll([asTyped, ...(isMistyped ? askAgain() : [])]);
  const [{ number } = { number: undefined }] = houses;
  const ours = fromAll(number ? [projectPlaces(city.id, number)] : []).then((all) => all.filter(isMeant));
  const early = houses.length > 0 ? await Promise.race([cityAnswer, pause(HEAD_START)]) : await cityAnswer;
  let places = early ?? (await firstWith(isMeant, [cityAnswer, ours, askOthers()]));
  if (early) places = [...places, ...(await ours)];
  if (early && houses.length > 0 && !places.some(isMeant)) {
    const more = await Promise.all([isMistyped ? [] : fromAll(askAgain()), askOthers()]);
    places = [...more.flat(), ...places];
  }

  const meant = places.filter(isMeant);
  const otherHouses = places.filter((place) => isHouse(place) && !isMeant(place));
  const streets = guesses.map(streetPlace);
  const others = asPlaces(places).filter((place) => !isHouse(place) && !streets.some(({ label }) => label === place.label));
  let results: Place[];
  // Whoever typed a number wants the house. The street only stands in for it.
  if (houses.length > 0) results = meant.length > 0 ? [...meant, ...otherHouses] : [...streets.slice(0, likely.length), ...otherHouses];
  // "Empire State Building" is not on its way to Empire Boulevard.
  else if (guesses[0].cost > AS_TYPED) results = [...others, ...meant, ...streets];
  else results = [...streets, ...others, ...meant];
  return unique(results).slice(0, MOST_RESULTS);
}
