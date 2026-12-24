import { MAX_FILE_BYTES } from "./image-file";

export type CsvError = "tooLarge" | "notCsv" | "openQuote" | "noRows";

/** Reads a CSV file into rows of cells. The first row holds the column names. */
export async function readCsv(file: Blob): Promise<{ rows: string[][] } | { error: CsvError }> {
  if (file.size > MAX_FILE_BYTES) return { error: "tooLarge" };
  const text = decode(await file.arrayBuffer());
  // Spreadsheet files and other binary files contain zero bytes; text does not.
  if (text.includes("\0")) return { error: "notCsv" };
  const rows = parseCsv(text);
  if (!rows) return { error: "openQuote" };
  return rows.length < 2 ? { error: "noRows" } : { rows };
}

/** Writes rows of cells as a CSV file that a spreadsheet opens without running anything in it. */
export function toCsv(rows: string[][]): string {
  const lines = rows.map((row) =>
    row
      // A cell that starts with one of these is a formula to a spreadsheet; the apostrophe makes it text.
      .map((cell) => (/^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell))
      .map((cell) => (/[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell))
      .join(","),
  );
  // Without the mark in front, Excel reads accents in its old character set.
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/** Excel on Windows still saves plain CSV in its old character set, which is not valid UTF-8 once a name has an accent. */
function decode(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Returns null when a quote is never closed, because every row after it would be read as one cell. */
export function parseCsv(text: string): string[][] | null {
  const header = text.slice(0, text.search(/[\r\n]|$/));
  const [delimiter] = [",", ";", "\t"].sort((a, b) => header.split(b).length - header.split(a).length);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let isQuoted = false;

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (isQuoted) {
      if (char !== '"') cell += char;
      else if (text[index + 1] === '"') cell += text[index++];
      else isQuoted = false;
    } else if (char === '"' && cell === "") {
      isQuoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (isQuoted) return null;
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);
  return rows;
}
