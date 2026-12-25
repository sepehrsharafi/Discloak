import { titleCase } from "@/lib/text";

/** Every borough fills in the address its own way. Any of these can be empty, or hold the whole address. */
export type SiteFields = {
  site_name?: string | null;
  site_number?: string | number | null;
  street_name?: string | null;
};

const LONGEST = 70;
const POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/gi;
const PART_POSTCODE = /^[A-Z]{1,2}\d{1,2}[A-Z]?$/i;
const HOUSE_NUMBER = String.raw`\d+[A-Z]?(?: ?(?:-|–|,|&|\/|to|and) ?\d+[A-Z]?)*`;
const ONLY_NUMBER = new RegExp(`^${HOUSE_NUMBER}$`, "i");
const STARTS_WITH_NUMBER = new RegExp(`^${HOUSE_NUMBER} [A-Z]`, "i");
const STREET =
  /\b(?:street|road|avenue|lane|drive|close|way|place|square|gardens?|court|crescent|terrace|grove|hill|mews|park|row|walk|yard|broadway|parade|green|gate|embankment|quay|wharf|approach|rise|vale|view|path|passage|circus|strand|common|market|buildings|villas|bridge|estate|parkway|piccadilly|kingsway|haymarket|cheapside|poultry|aldwych|whitehall|eastway|westway)\b/i;
const PLACEHOLDER = /^(?:street record|n\/?a|null|none|unknown|0)$|pseudo street/i;
const PART_OF_BUILDING =
  /^(?:the )?(?:(?:lower |upper |raised )?(?:basement|ground|first|second|third|fourth|fifth|top)\b.*\b(?:floors?|flat)|flats?|units?|apartments?|rooms?|shop|floors?)\b[^,]*$/i;
const CITY = /^(?:(?:greater )?london\b|(?:bristol|nottingham(?: city)?)$)/i;
const UNFINISHED = /\b(?:of|to|at|and|with|between|fronting|adjoining|adjacent|behind|no)$/i;

/** One tidy piece of an address. Capitals become "High Street". */
function clean(text: string | number | null | undefined) {
  const tidy = String(text ?? "")
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
    .replace(/^street record,? (?=\S)| (?:greater )?london$/gi, "");
  if (PLACEHOLDER.test(tidy)) return "";
  return /[a-z]{2}/.test(tidy) ? tidy : titleCase(tidy);
}

/** "Land To The Rear Of 12a" becomes "Land to the rear of 12A", roughly. */
const settleCase = (address: string) =>
  address
    .replace(/(?<=\S )(?:Of|To|And|At|On|In|Between|By|With)\b|(?<=[a-z] )The\b/g, (word) => word.toLowerCase())
    .replace(/(?<=\d[A-Z]?) [-–] (?=\d)/gi, "-")
    .replace(/ (?:aka|also known as)\b.*$/i, "")
    .replace(/\b\d+[a-z]\b/g, (number) => number.toUpperCase())
    .replace(/^[a-z]/, (letter) => letter.toUpperCase());

/** "106, Alexandra Park Road, London, N10 2AE" becomes ["106 Alexandra Park Road"]. */
function linesOf(siteName: string) {
  const lines: string[] = [];
  const text = siteName.replace(POSTCODE, "").replace(/\([^)]*\)/g, "");
  // A comma between house numbers, as in "12, 14 High Street", does not start a new line.
  for (const raw of text.split(/[\r\n]+|,(?! ?\d+[A-Z]?\b(?! [A-Z]{3}))/i)) {
    const line = clean(raw);
    if (!line || PART_POSTCODE.test(line) || CITY.test(line)) continue;
    const previous = lines.at(-1);
    if (previous && (ONLY_NUMBER.test(previous) || UNFINISHED.test(previous))) lines[lines.length - 1] = `${previous} ${line}`;
    else lines.push(line);
  }
  return lines;
}

function shorten(address: string) {
  if (address.length <= LONGEST) return address;
  const cut = address.slice(0, LONGEST);
  return cut.slice(0, Math.max(cut.lastIndexOf(","), cut.lastIndexOf(" and "), cut.lastIndexOf(" ("), 0) || cut.lastIndexOf(" "));
}

function compose({ site_name, site_number, street_name }: SiteFields) {
  const number = clean(site_number);
  const street = clean(street_name);
  const isStreet = STREET.test(street);
  // Some forms repeat the number in the street.
  if (STARTS_WITH_NUMBER.test(street) && isStreet) return street;
  if (ONLY_NUMBER.test(number) && isStreet) return `${number} ${street}`;

  const lines = linesOf(String(site_name ?? ""))
    .map((line) => line.replace(/^development (?:site )?(?:at )?(?=\S)|^(?:at|and) /i, ""))
    .filter((line) => !PART_OF_BUILDING.test(line));
  const main = lines.find((line) => STARTS_WITH_NUMBER.test(line) && (STREET.test(line) || !isStreet)) ?? lines[0];
  // In some boroughs the street field holds the town, so the lines go first.
  if (ONLY_NUMBER.test(number) && street && !(main && /\d/.test(main) && STREET.test(main))) return `${number} ${street}`;
  if (!main) return isStreet ? street : "";

  const next = lines[lines.indexOf(main) + 1];
  // "Land adjacent to 8" needs its street right behind it.
  if (/\d[A-Z]?$/i.test(main) || UNFINISHED.test(main)) return `${main} ${street || next || ""}`.trim();
  if (/\d/.test(main) && STREET.test(main)) return main;
  const road = (isStreet && street) || lines.find((line) => line !== main && STREET.test(line)) || next || "";
  if (road.toLowerCase().startsWith(main.toLowerCase())) return road;
  return !road || main.toLowerCase().includes(road.toLowerCase()) ? main : `${main}, ${road}`;
}

/** "71 Station Approach", "Land rear of 143 Erith Road", "Orchard Wharf, Orchard Place". Empty when unknown. */
export const siteAddress = (fields: SiteFields) => shorten(settleCase(compose(fields)));
