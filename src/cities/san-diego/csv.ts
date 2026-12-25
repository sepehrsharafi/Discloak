/** Reads a table that is too large to keep in memory, one row at a time. Quoted cells can hold commas and line breaks. */
export async function* readCsv(chunks: AsyncIterable<string>): AsyncGenerator<Record<string, string>> {
  let names: string[] | undefined;
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let previous = "";
  for await (const chunk of chunks) {
    for (const character of chunk) {
      if (quoted) {
        if (character === '"') quoted = false;
        else cell += character;
      } else if (character === '"') {
        // Two quotes in a row are one that belongs to the text.
        if (previous === '"') cell += '"';
        quoted = true;
      } else if (character === ",") {
        row.push(cell);
        cell = "";
      } else if (character === "\n") {
        row.push(cell.replace(/\r$/, ""));
        cell = "";
        if (!names) names = row;
        else if (row.length === names.length) yield Object.fromEntries(names.map((name, index) => [name, row[index]]));
        row = [];
      } else cell += character;
      previous = character;
    }
  }
}
