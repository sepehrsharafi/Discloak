import type { ProjectKind } from "../types";
import { isBigConversion, isWholeBuilding } from "../france/sitadel";
import { withoutAccents } from "../france/streets";

/** Lower case, no accents, plain apostrophes and single spaces. Some records hold a stray Windows apostrophe. */
export const plainText = (text: string) =>
  withoutAccents(text.replace(/[\u0092’]/g, "'"))
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Buildings that go up for a season or a few years. */
const TEMPORARY =
  /saisonni|temporaire|provisoire|precaire|demontable|modulaire|conteneur|container|bungalow|algeco|peniche|flottant|yourte|chapiteau/;

const BUILDING =
  "(?:batiments?|immeubles?|maisons?|pavillons?|hotels? particuliers?|hotels?|residences?|ensembles? (?:immobiliers?|de batiments)|tours?|" +
  "logements|bureaux|creches?|ecoles?|colleges?|lycees?|groupes? scolaires?|gymnases?|piscines?|centres?|equipements?|" +
  "hopital|cliniques?|foyers?|eglises?|musees?|theatres?|ateliers?|entrepots?|hangars?|garages?|usines?)";
const SOME = "(?:d'un |d'une |de la |du |des |de l'|de |d'|un |une |le |la |l')?(?:\\d+ |deux |trois |quatre |cinq |six )?(?:nouveaux? |nouvelle |nouvel |ancien |ancienne |grand )?";

const CONSTRUCTION = `(?:re)?construction (?:neuve )?${SOME}${BUILDING}\\b`;
const NEW_BUILDING = new RegExp(`\\b${CONSTRUCTION}`);
const OPENS_WITH_NEW_BUILDING = new RegExp(`^(?:la )?${CONSTRUCTION}`);
/** Works that only add to a building that stays. */
const ADDITION = /^(?:la |l'|une |projet d')?(?:extension|surelevation|couverture|creation (?:d'une|de) (?:mezzanine|couverture|niveau))|construction existante|d'une construction,? a r ?\+/;

const WHOLE_DEMOLITION = new RegExp(`\\bdemolition (?:(?:totale|complete) )?${SOME}${BUILDING}\\b`);
/** Parts of a building, and structures too small to count as one. */
const PART_OR_SHED =
  /partiel|plancher|toiture|charpente|murs? |cloison|escalier|tremie|souche|cheminee|facade|dalle|verriere|veranda|balcon|terrasse|appentis|cabanon|abri|annexe|edicule|kiosque|local |locaux |sanitaire|guerite|\bbox|auvent|extension|cloture|passerelle|sur le toit/;

const NUMBER = "(\\d{1,3}(?: \\d{3})+|\\d+)(?:[.,]\\d+)?";

/** "surface créée : 12 447,5 m²" gives 12447. The largest one when there are several. */
function areaAfter(text: string, words: string) {
  const found = [...text.matchAll(new RegExp(`(?:surface|sdp)[a-z ()]{0,40}${words}[^\\d.;]{0,25}?${NUMBER} ?m`, "g"))];
  return Math.max(0, ...found.map((match) => Number(match[1].replaceAll(" ", ""))));
}

export const areasOf = (text: string) => ({
  created: areaAfter(text, "creee?s?"),
  changed: areaAfter(text, "changeant de (?:sous-)?destination"),
  demolished: areaAfter(text, "demolie?s?"),
});

/** "R+5", and "R+5 + attique + combles" for the floors under the roof. An attic for machines is not one. */
const LEVELS = /\br ?\+ ?(\d{1,2})\b((?: ?(?:\+|et|avec) ?(?:1 etage en )?(?:attique|combles?|c)\b(?! tech))*)/g;

/**
 * Floors above ground: "R+9" is the ground floor and nine more. The highest
 * part counts in "R+4 à R+10". Only read where the new building is described.
 */
export function floorsOf(text: string) {
  const start = text.search(NEW_BUILDING);
  if (start < 0) return undefined;
  const [description] = text.slice(start).split(/demoli|existant|rehabilit|construction (?:voisine|conservee)|surface/);
  const levels = [...description.matchAll(LEVELS)].map(
    ([, upstairs, roof]) => 1 + Number(upstairs) + (roof.match(/attique|comble|\bc\b/g)?.length ?? 0),
  );
  return levels.length > 0 ? Math.max(...levels) : undefined;
}

const HOMES = [
  /(?:creation|construction|realisation|programme|immeuble|batiment|residence|ensemble) (?:d'habitation )?(?:de |comprenant |comportant )(\d{1,4}) (?:nouveaux )?logements?\b/g,
  /\b(\d{1,4}) (?:nouveaux )?logements? (?:sociaux |familiaux |etudiants? |collectifs |intermediaires )?crees?\b/g,
];

/** The number of new homes. Left out when a text gives more than one. */
export function homesOf(text: string) {
  const counts = new Set(HOMES.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => Number(match[1]))));
  const [count] = counts;
  return counts.size === 1 && count > 0 ? count : undefined;
}

export type Works = { isNew?: boolean; homes?: number; created: number; changed: number };

/**
 * What a permit is about, from the city's description. `works` holds what the
 * national register knows, if the permit is in there already.
 */
export function kindFromText(type: "PC" | "PD" | "DP", text: string, works?: Works): ProjectKind | null {
  if (TEMPORARY.test(text)) return null;
  if (type === "PD") {
    const { demolished } = areasOf(text);
    const small = demolished > 0 && demolished < 100;
    return WHOLE_DEMOLITION.test(text) && !PART_OR_SHED.test(text) && !small ? "demolition" : null;
  }
  const written = areasOf(text);
  const size = {
    homes: works?.homes ?? homesOf(text),
    created: works?.created || written.created,
    // The register also counts floors that are only renovated, so the text goes first.
    changed: written.changed || works?.changed || 0,
  };
  // Without an area, only a building with several floors or homes is sure to be a real one.
  const isReal = size.created > 0 ? isWholeBuilding(size) : (floorsOf(text) ?? 0) > 1 || (size.homes ?? 0) > 1;
  const isNew = NEW_BUILDING.test(text) || works?.isNew;
  const isAddition = ADDITION.test(text) && !OPENS_WITH_NEW_BUILDING.test(text);
  if (type === "PC" && isNew && !isAddition && isReal) return "new_building";
  return isBigConversion(size) ? "conversion" : null;
}
