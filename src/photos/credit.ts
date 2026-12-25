const LONGEST = 80;

export const plainText = (html = "") => html.replace(/<[^>]*>/g, " ").replace(/&\w+;/g, " ").replace(/\s+/g, " ").trim();

/** Many authors wrap their name in a sentence, or in a wish about how to be credited. */
const SENTENCES = [
  /^(?:This (?:illustration was made by|picture belongs to|photo was taken by participant\/team)|The original uploader was|No machine-readable author provided\.) (.+?)(?: assumed| as part of| at \w+ Wikipedia| Please| You must| ?\.(?: |$))/,
  /^Thank you to indicate this credit line.*?Credit ?: ?(.+?) - /,
];

/** The name to thank for a photo, from the HTML that Wikimedia Commons keeps about its author. */
export function authorName(author?: string, attribution?: string) {
  const wished = plainText(attribution).replace(/^© ?/, "").replace(/ ?\/ ?Wikimedia Commons$/i, "");
  const text = wished || plainText(author);
  const name = SENTENCES.reduce((found, sentence) => found.match(sentence)?.[1] ?? found, text)
    .replace(/\s*\(\s*talk\s*\)/gi, "")
    // Some templates say everything twice, once for machines.
    .replace(/^(.+) \1$/, "$1");
  if (!name) return "Unknown author";
  if (name.length <= LONGEST) return name;
  const short = name.replace(/ ?\(.*$/, "");
  return short.length <= LONGEST ? short : `${short.slice(0, short.lastIndexOf(" ", LONGEST))}…`;
}
