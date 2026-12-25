/** File names that give away a picture nobody took on the spot. */
const NOT_A_PHOTO =
  /photo ?montage|render(?:ing|ed)?\b|\bcgi\b|visuali[sz]ation|drawing|sketch|engraving|lithograph|painting|postcard|post card|\bmodel\b|maquette|blueprint|floor ?plan|\bplans?\b|\bmap\b|elevation|proposal|proposed|perspective|dessin|gravure|carte postale|\blogo\b|interior|int[eé]rieur|lobby|plaque/i;
/** One part of a building, or something that stands in front of it. */
const ONLY_A_PART =
  /\b(?:tomb(?:stone)?|gravestone|statue|sculpture|sign|detail|platform|stairs?|staircase|escalier|stained glass|ceiling|orgue|nef|door)\b|porte d'entr[eé]e/i;
/** "about 1901", "27.2.1926" or a year at the very end, unless a camera counted up to it: "IMG 1876.jpg". */
const LONG_AGO =
  /\b(?:about|around|circa|c\.) ?1[5-9]\d\d\b|\b\d{1,2}[.-]\d{1,2}[.-]19[0-7]\d\b|(?<!\d|\b(?:img|image|dsc\w?|dscn|dscf|p|photo)[ -]?)1[5-9]\d\d\.\w+$/i;
/** Pictures in the public domain because of their age rarely have a known author. */
const NOT_THE_PHOTOGRAPHER = /unknown|inconnu|anonym|agence rol|si[eè]cle|^original ?:/i;

/** Whether a file is, by its name and its author, a real and recent photo of the outside of a building. */
export function isRealPhoto(file: string, author = "") {
  const name = file.replaceAll("_", " ");
  return !NOT_A_PHOTO.test(name) && !ONLY_A_PART.test(name) && !LONG_AGO.test(name) && !NOT_THE_PHOTOGRAPHER.test(author);
}
