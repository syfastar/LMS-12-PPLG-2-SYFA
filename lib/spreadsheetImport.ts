import readXlsxFile from "read-excel-file/node";

export type ImportedRow = {
  rowNumber: number;
  values: Record<string, string>;
};

type HeaderAliases = Record<string, string[]>;

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 1000;

export class SpreadsheetInputError extends Error {}

function cellText(value: unknown) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value).trim();
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object" && "text" in value && typeof value.text === "string") {
    return value.text.trim();
  }
  return "";
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"' && cell.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((item) => item.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  if (quoted) throw new SpreadsheetInputError("CSV memiliki tanda kutip yang tidak berpasangan.");
  row.push(cell);
  if (row.some((item) => item.trim())) rows.push(row);
  return rows;
}

function normalizeHeader(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export async function readSpreadsheet(file: File): Promise<string[][]> {
  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    throw new SpreadsheetInputError("File wajib berisi data dan maksimal 5 MB.");
  }

  const extension = file.name.toLowerCase().split(".").pop();
  const buffer = Buffer.from(await file.arrayBuffer());
  if (extension === "csv") {
    return parseCsv(buffer.toString("utf8").replace(/^\uFEFF/, ""));
  }
  if (extension !== "xlsx") {
    throw new SpreadsheetInputError("Gunakan file Excel .xlsx atau CSV UTF-8.");
  }
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new SpreadsheetInputError("Isi file .xlsx tidak valid.");
  }

  let sheets;
  try {
    sheets = await readXlsxFile(buffer);
  } catch {
    throw new SpreadsheetInputError("File Excel rusak atau formatnya tidak didukung.");
  }
  const rows = sheets[0]?.data || [];
  if (!rows.length) throw new SpreadsheetInputError("Sheet pertama kosong.");
  return rows.map((row) => row.map(cellText));
}

export function mapSpreadsheetRows(matrix: string[][], aliases: HeaderAliases): ImportedRow[] {
  const normalizedAliases = new Map(
    Object.entries(aliases).map(([field, names]) => [
      field,
      new Set(names.map(normalizeHeader)),
    ]),
  );
  const scanLimit = Math.min(matrix.length, 10);
  let headerIndex = -1;
  let headerFields = new Map<string, number>();
  let bestScore = 0;

  for (let index = 0; index < scanLimit; index += 1) {
    const candidate = new Map<string, number>();
    matrix[index].forEach((header, columnIndex) => {
      const normalized = normalizeHeader(header);
      for (const [field, names] of normalizedAliases) {
        if (names.has(normalized)) candidate.set(field, columnIndex);
      }
    });
    if (candidate.size > bestScore) {
      bestScore = candidate.size;
      headerIndex = index;
      headerFields = candidate;
    }
  }

  if (headerIndex < 0) {
    throw new SpreadsheetInputError("Header kolom tidak dikenali. Periksa template file yang digunakan.");
  }

  const dataRows = matrix.slice(headerIndex + 1).filter((row) => row.some((value) => value.trim()));
  if (dataRows.length > MAX_ROWS) throw new SpreadsheetInputError(`Maksimal ${MAX_ROWS} baris data per impor.`);

  return dataRows.map((row, index) => {
    const values: Record<string, string> = {};
    for (const [field, columnIndex] of headerFields) values[field] = row[columnIndex]?.trim() || "";
    return { rowNumber: headerIndex + index + 2, values };
  });
}
