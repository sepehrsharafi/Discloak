import type { LatLon } from "@/cities/types";
import { finishedKind, isLoose, mistypedKind, nameKey, streetWords } from "./street-words";
import { typingMistakes } from "./typing-mistakes";

export type Street = LatLon & {
  name: string;
  district: string;
  /** In how many pieces the map has it, which says how long it is. */
  size: number;
};

export type Guess = {
  street: Street;
  /** 0 is exactly what was typed. A typing mistake costs more than half a point. */
  cost: number;
  /** Whether the last word was typed to its end, as far as anyone can tell. */
  complete: boolean;
};

export type StreetIndex = {
  streets: Street[];
  words: string[][];
  /** Which streets have a word in their name. */
  streetsWith: Map<string, number[]>;
  /** Every name there is, as `nameKey` spells it. */
  names: Set<string>;
};

export function createStreetIndex(streets: Street[]): StreetIndex {
  const words = streets.map(({ name }) => [...new Set(streetWords(name))]);
  const streetsWith = new Map<string, number[]>();
  words.forEach((list, street) => {
    for (const word of list) {
      const known = streetsWith.get(word);
      if (known) known.push(street);
      else streetsWith.set(word, [street]);
    }
  });
  return { streets, words, streetsWith, names: new Set(streets.map(({ name }) => nameKey(name))) };
}

type Fit = { cost: number; complete: boolean };

const UNFINISHED = 0.1;
const MISTAKE = 0.6;
/** The first letter is hardly ever wrong. */
const WRONG_START = 0.4;
/** A kind of street or a direction that this street does not have. */
const WRONG_KIND = 0.5;
/** The same for a single letter at the end, which may be on its way to anything. */
const WRONG_LETTER = 0.05;
/** Every other word of the name that was not typed. */
const LEFT_OUT = 0.15;
const LEFT_OUT_LOOSE = 0.02;

function fit(typed: string, word: string, isLast: boolean): Fit | null {
  if (typed === word) return { cost: 0, complete: true };
  if (isLast && word.startsWith(typed)) return { cost: UNFINISHED, complete: word.length - typed.length === 1 };
  // Numbers and short words are too easy to take for one another.
  if (/\d/.test(typed + word) || typed.length < 4 || word.length < 4) return null;
  const most = typed.length < 8 ? 1 : 2;
  const start = typed[0] === word[0] ? 0 : WRONG_START;
  const mistakes = typingMistakes(typed, word, most);
  if (mistakes <= most) return { cost: mistakes * MISTAKE + start, complete: true };
  if (!isLast || word.length <= typed.length) return null;
  const begun = typingMistakes(typed, word.slice(0, typed.length), most);
  return begun <= most ? { cost: begun * MISTAKE + start + UNFINISHED, complete: false } : null;
}

function matchWords({ streets, words, streetsWith }: StreetIndex, typed: string[]): Guess[] {
  const telling = typed.filter((word) => !isLoose(word));
  // "North Street" has nothing else to go by.
  const needed = telling.length > 0 ? telling : typed;
  let found: Map<number, Fit> | null = null;
  for (const word of needed) {
    const isLast = word === typed.at(-1);
    const next = new Map<number, Fit>();
    for (const [candidate, places] of streetsWith) {
      const fits = fit(word, candidate, isLast);
      if (!fits) continue;
      for (const street of places) {
        const before: Fit | undefined = found ? found.get(street) : { cost: 0, complete: true };
        if (!before) continue;
        const cost = before.cost + fits.cost;
        const known = next.get(street);
        if (!known || cost < known.cost) next.set(street, { cost, complete: before.complete && fits.complete });
      }
    }
    if (next.size === 0) return [];
    found = next;
  }
  if (!found) return [];

  const loose = telling.length > 0 ? typed.filter(isLoose) : [];
  return [...found].map(([street, { cost, complete }]) => {
    const name = words[street];
    const wrong = loose.filter((word) => !name.includes(word));
    const wrongCost = wrong.reduce((sum, word) => sum + (word === typed.at(-1) && word.length === 1 ? WRONG_LETTER : WRONG_KIND), 0);
    const nameLoose = name.filter(isLoose).length;
    const leftOutLoose = Math.max(0, nameLoose - (typed.length - telling.length - wrong.length));
    const leftOut = Math.max(0, name.length - nameLoose - telling.length);
    return { street: streets[street], cost: cost + wrongCost + leftOut * LEFT_OUT + leftOutLoose * LEFT_OUT_LOOSE, complete };
  });
}

/** The last word may be the beginning of a name or of a kind of street. */
function matchUnfinished(index: StreetIndex, typed: string[]): Guess[] {
  const kind = typed.length > 1 ? finishedKind(typed.at(-1)!) : undefined;
  if (!kind) return matchWords(index, typed);
  const best = new Map<Street, Guess>();
  for (const guess of [...matchWords(index, typed), ...matchWords(index, [...typed.slice(0, -1), kind])]) {
    if (guess.cost < (best.get(guess.street)?.cost ?? Infinity)) best.set(guess.street, guess);
  }
  return [...best.values()];
}

/** A town, a postcode or an apartment may stand behind the street. */
const MOST_BEHIND = 4;
const BEHIND = 0.6;

/** The streets someone may mean, the likeliest first, and the longest of those that fit equally well. */
export function findStreets(index: StreetIndex, typed: string, limit = 5): Guess[] {
  const words = streetWords(typed).map((word) => (index.streetsWith.has(word) ? word : (mistypedKind(word) ?? word)));
  for (let behind = 0; behind <= MOST_BEHIND && behind < words.length; behind++) {
    const rest = words.slice(0, words.length - behind);
    // Nobody finds a street by "north" when more was typed.
    if (behind > 0 && rest.every(isLoose)) break;
    const guesses = matchUnfinished(index, rest);
    if (guesses.length === 0) continue;
    guesses.sort((a, b) => a.cost - b.cost || b.street.size - a.street.size);
    // Next to a good match, a far-fetched one only distracts.
    return guesses
      .filter(({ cost }) => cost <= guesses[0].cost + MISTAKE - 0.05)
      .slice(0, limit)
      .map((guess) => (behind > 0 ? { ...guess, cost: guess.cost + BEHIND } : guess));
  }
  return [];
}
