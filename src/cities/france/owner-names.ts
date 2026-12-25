import type { Owner } from "../types";

/** One right on a parcel, as the tax office lists it. The list leaves out private persons. */
export type Right = {
  /** "P - Propriétaire". A manager or a tenant is listed too, with a letter of its own. */
  right: string;
  /** Nine digits for everyone in the company register, otherwise a number of the tax office. */
  number: string;
  /** The official code for the kind of company or body: "6540" is an SCI. */
  form: string;
  name: string;
};

/** Owner, landlord of a building lease, landlord of a renovation lease, and owner without the use. */
const OWNS = /^[PBVN]\b/;
/** Whoever looks after a building that is divided among several owners. */
const MANAGES_SHARED = /^S\b/;
const REGISTERED = /^\d{9}$/;

/** Shared buildings, undivided estates and everything else that stands for a group of people. */
const SHARED = /\bCOPR|\bSDC\b|\bSYND\w* (?:DES? )?(?:CO)?PROP|INDIVIS|\bPROPRIETAIRES\b|\b(?:HOIRIE|HOIRS|HERITIERS?|CONSORTS?|SUCC|SUCCESSION|FAMILLE)\b/;
/** Words that only stand before the name of a person. "M" may also be an initial, as in "SCI M T N". */
const PERSON = /\b(?:MR|MME|MLLE|MELLE|MONSIEUR|MADAME|MADEMOISELLE|EPOUX|EPOUSE|VEUVE|VVE|NEE|USUFRUIT\w*)\b|(?:^|\b(?:SCI|DE|ET) )M\.? [A-Z]{3,}/;
/** Everything after these words names a contact, not the owner. */
const CARE_OF = /\s+(?:C ?\/ ?O|C O|CHEZ|REP(?:RESENTEE?)? PAR|PAR M(?:R|ME)?)\s.*$/;

const FIRST_NAMES = new Set(
  (
    "ADRIEN ALAIN ALBERT ALEXANDRE ALEXIS ALFRED ALICE ALINE AMELIE ANDRE ANDREE ANNA ANNE ANNIE ANTOINE ARMAND ARNAUD ARTHUR " +
    "AUGUSTE AUGUSTIN BENJAMIN BENOIT BERNARD BERTRAND BLANCHE BRIGITTE BRUNO CAMILLE CATHERINE CECILE CHANTAL CHARLES CHARLOTTE " +
    "CHRISTIAN CHRISTIANE CHRISTINE CHRISTOPHE CLAIRE CLAUDE CLEMENT COLETTE DANIEL DANIELE DAVID DENIS DENISE DIDIER DOMINIQUE " +
    "EDMOND EDOUARD ELIANE ELIE ELISABETH EMILE EMILIE EMMANUEL ERIC ERNEST ETIENNE EUGENE EVELYNE FABRICE FELIX FERNAND FLORENCE " +
    "FRANCINE FRANCIS FRANCK FRANCOIS FRANCOISE FREDERIC GABRIEL GASTON GENEVIEVE GEORGES GERARD GERMAINE GILBERT GILLES GUILLAUME " +
    "GUSTAVE GUY HELENE HENRI HENRIETTE HERVE HUBERT HUGUES IRENE ISABELLE JACKY JACQUELINE JACQUES JEAN JEANNE JEROME JOEL JOSEPH " +
    "JOSETTE JULES JULIEN JULIETTE LAURENCE LAURENT LEON LOUIS LOUISE LUC LUCETTE LUCIEN LUCIENNE LUDOVIC MADELEINE MARC MARCEL " +
    "MARCELLE MARGUERITE MARIE MARTHE MARTIN MARTINE MATHILDE MATHIEU MAURICE MAX MICHEL MICHELE MICHELINE MONIQUE NATHALIE NICOLAS " +
    "NICOLE NOEL ODETTE OLIVIER PASCAL PATRICE PATRICIA PATRICK PAUL PAULETTE PAULINE PHILIPPE PIERRE RAOUL RAYMOND RAYMONDE REGINE " +
    "REGIS REMI RENE RENEE RICHARD ROBERT ROGER ROLAND ROMAIN ROSE SALOMON SAMUEL SEBASTIEN SERGE SIMON SIMONE SOPHIE STEPHANE SUZANNE " +
    "SYLVAIN SYLVIE THERESE THIERRY THOMAS VALERIE VICTOR VINCENT VIRGINIE VIVIANE XAVIER YANN YVES YVETTE YVONNE"
  ).split(" "),
);

/** Public law starts with a 7 or a 4. Two more codes are for embassies and international bodies. */
const PUBLIC_FORM = /^(?:[47]|3205|3210)/;
/** Sole traders and groups without a legal personality are people. 91 is for shared buildings. */
const PRIVATE_FORM = /^(?:[12]|91|$)/;

/** Whether an owner may be named. Every doubt ends as "private". */
export function classifyRight({ number, form, name }: Omit<Right, "right">): Owner["kind"] {
  const owner = name.toUpperCase().replace(CARE_OF, "");
  if (!/[A-Z]{2}/.test(owner) && !REGISTERED.test(number)) return "private";
  if (PRIVATE_FORM.test(form) || SHARED.test(owner) || PERSON.test(owner)) return "private";
  if (PUBLIC_FORM.test(form)) return "public_body";
  if (readsLikePerson(owner, form)) return "private";
  return REGISTERED.test(number) ? "company" : "private";
}

/**
 * Some associations and housing bodies are named after somebody: "MARIE
 * LAURENT". Without a legal form in front, nobody could tell them from a person.
 */
function readsLikePerson(owner: string, form: string) {
  const words = owner.trim().split(/\s+/);
  const showsItsForm = NAMES_ITS_FORM.test(owner) || FORM_LABELS.some(([pattern]) => pattern.test(form));
  return !showsItsForm && words.length > 1 && words.length < 4 && FIRST_NAMES.has(words[0].split("-")[0]);
}

/** The owner of a parcel, or null when it has none that may be named. */
export function ownerOf(rights: Right[]) {
  const owners = rights.filter(({ right }) => OWNS.test(right));
  // One person among several owners is enough to keep the parcel private.
  if (owners.length === 0 || owners.some((owner) => classifyRight(owner) === "private")) return null;
  return owners[0];
}

/**
 * Whether the list shows that a parcel belongs to somebody who may not be
 * named: a person, or everyone with a share in the building. A parcel with
 * only a tenant or a manager has an owner nobody knows.
 */
export const isPrivatelyOwned = (rights: Right[]) =>
  !ownerOf(rights) && rights.some(({ right }) => OWNS.test(right) || MANAGES_SHARED.test(right));

/** Names of companies often are just a word or a surname. Their legal form shows what they are. */
const FORM_LABELS: [RegExp, string][] = [
  [/^6541/, "SCCV"],
  [/^6540/, "SCI"],
  [/^65/, "Société civile"],
  [/^57/, "SAS"],
  [/^54/, "SARL"],
  [/^52/, "SNC"],
];
const NAMES_ITS_FORM =
  /\b(?:S ?C ?I|SC|SCCV|SCPI|SAS|SASU|SARL|EURL|SNC|SA|SOC|STE|SOCIETE|CIE|COMPAGNIE|GROUPE|FONCIERE|IMMOBILIERE|BANQUE|FONDATION|ASSOCIATION)\b/;

const UPPERCASE = new Set([
  "SCI", "SC", "SCCV", "SCPI", "SAS", "SASU", "SARL", "EURL", "SA", "SNC", "GIE", "OPH", "HLM", "ASL", "SNCF", "RATP", "RIVP",
  "ICF", "EDF", "GDF", "RTE", "BNP", "AXA", "CNP", "CIC", "BPCE", "BTP", "CDC", "ZAC", "APHP", "UGC", "ADIM", "RD", "II", "III", "IV", "VI", "VII", "VIII",
]);
const SMALL = new Set(["de", "du", "des", "la", "le", "les", "et", "en", "sur", "a", "au", "aux", "pour", "par", "d", "l"]);
/** The list is in capitals without accents. These are the words that come back most. */
const ACCENTS: Record<string, string> = {
  etat: "État", societe: "Société", immobiliere: "Immobilière", fonciere: "Foncière", hopitaux: "Hôpitaux", hopital: "Hôpital",
  regie: "Régie", region: "Région", departement: "Département", metropole: "Métropole", communaute: "Communauté",
  residence: "Résidence", residences: "Résidences", generale: "Générale", electricite: "Électricité", universite: "Université",
  universites: "Universités", ministere: "Ministère", education: "Éducation", ecole: "École", eglise: "Église", securite: "Sécurité",
  prevoyance: "Prévoyance", epargne: "Épargne", developpement: "Développement", reseau: "Réseau", amenagement: "Aménagement",
  equipement: "Équipement", congregation: "Congrégation", diocesaine: "Diocésaine", mediterranee: "Méditerranée", hotel: "Hôtel",
  hotels: "Hôtels", republique: "République", theatre: "Théâtre", musee: "Musée", federation: "Fédération", elysees: "Élysées",
  credit: "Crédit", rhone: "Rhône", mobilites: "Mobilités", francais: "Français", francaise: "Française", euromediterranee: "Euroméditerranée", etablissement: "Établissement", hoteliere: "Hôtelière", a: "à",
};

function word(text: string, index: number) {
  const lower = text.toLowerCase();
  if (UPPERCASE.has(text) || /\d/.test(text)) return text;
  if (index > 0 && SMALL.has(lower)) return ACCENTS[lower] ?? lower;
  // Letters without a vowel are initials: "BGV", "KSG".
  if (/^[^AEIOUY]+$/.test(text) && text !== "ST") return text;
  return ACCENTS[lower] ?? lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** "ICF LA SABLIERE SA D'HLM" and "SEQENS SOCIETE ANONYME D'HABITATIONS A LOYER MOD" say what they are, not who. */
const SOCIAL_HOUSING = /[ ,-]+(?:SOCIETE ANONYME|SA) *D ?'? ?H(?:ABIT\w*|LM| L M)\b.*$/;

/** A name as shown to people, for owners that are not private. */
export function displayName({ name, form }: Pick<Right, "name" | "form">) {
  const owner = name
    .toUpperCase()
    .replace(CARE_OF, "")
    .replace(SOCIAL_HOUSING, "")
    .replace(/^ETAT PAR /, "ETAT, ")
    // Apostrophes went missing: "DIRECTION DE L IMMOBILIER".
    .replace(/\b([DL]) (?=[AEIOUYH][A-Z]{2})/g, "$1'")
    .replace(/\s+/g, " ")
    .trim();
  const label = NAMES_ITS_FORM.test(owner) ? undefined : FORM_LABELS.find(([code]) => code.test(form))?.[1];
  const parts = owner.split(" ");
  const isLetter = (part?: string) => part?.length === 1;
  const shown = parts
    .map((part, index) => {
      // Initials set apart, as in "P A C A", are not the small words they look like.
      if (isLetter(part) && (isLetter(parts[index - 1]) || isLetter(parts[index + 1]))) return part;
      // "SCI du 22 Rue Gentil", but "SCI Les Collines".
      if (index === 0 && label && /^(?:DE|DU|DES)$/.test(part)) return part.toLowerCase();
      return part.replace(/[A-Z\d]+/g, (letters, at: number) => {
        // "D'HABITATION" and "SAINT-DENIS": what follows the sign is a word of its own.
        const isArticle = /^[DL]$/.test(letters) && part[at + 1] === "'";
        if (isArticle) return index > 0 ? letters.toLowerCase() : letters;
        return word(letters, index + at);
      });
    })
    .join(" ");
  return [label, shown].filter(Boolean).join(" ");
}
