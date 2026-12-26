/** Turns text into rows, one piece after the other. Quoted cells can hold separators and line breaks. */
function createReader(separator: string) {
  let names: string[] | undefined;
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let previous = "";

  function* endRow() {
    row.push(cell.replace(/\r$/, ""));
    cell = "";
    if (!names) names = row;
    else if (row.length === names.length) yield Object.fromEntries(names.map((name, index) => [name, row[index]]));
    row = [];
  }

  return {
    *read(text: string): Generator<Record<string, string>> {
      for (const character of text) {
        if (quoted) {
          if (character === '"') quoted = false;
          else cell += character;
        } else if (character === '"') {
          // Two quotes in a row are one that belongs to the text.
          if (previous === '"') cell += '"';
          quoted = true;
        } else if (character === separator) {
          row.push(cell);
          cell = "";
        } else if (character === "\n") yield* endRow();
        // Some files begin with an invisible mark.
        else if (character !== "\uFEFF") cell += character;
        previous = character;
      }
    },
    /** The last row often has no line break behind it. */
    *end() {
      if (cell || row.length > 0) yield* endRow();
    },
  };
}

/** Reads a table that is too large to keep in memory, one row at a time. */
export async function* readCsv(chunks: AsyncIterable<string>, separator = ","): AsyncGenerator<Record<string, string>> {
  const reader = createReader(separator);
  for await (const chunk of chunks) yield* reader.read(chunk);
  yield* reader.end();
}

/** The same for a table that is there already. */
export function parseCsv(text: string, separator = ",") {
  const reader = createReader(separator);
  return [...reader.read(text), ...reader.end()];
}
