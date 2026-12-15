import assert from "node:assert/strict";
import { test } from "node:test";
import { createCsvContent } from "../components/csvDownload";
import { mapSpreadsheetRows, readSpreadsheet, SpreadsheetInputError } from "../lib/spreadsheetImport";

test("CSV import parses quoted commas, escaped quotes, and embedded newlines", async () => {
  const file = new File(
    ['Nama,Email,NIS\r\n"Doe, Jane",jane@example.com,0012\r\n"Line 1\nLine 2",line@example.com,0013'],
    "accounts.csv",
  );
  const rows = mapSpreadsheetRows(await readSpreadsheet(file), {
    nama: ["nama"],
    email: ["email"],
    nis: ["nis"],
  });

  assert.deepEqual(rows, [
    { rowNumber: 2, values: { nama: "Doe, Jane", email: "jane@example.com", nis: "0012" } },
    { rowNumber: 3, values: { nama: "Line 1\nLine 2", email: "line@example.com", nis: "0013" } },
  ]);
});

test("CSV import rejects unclosed quotes as a client input error", async () => {
  const file = new File(["Nama,Email\n\"Belum ditutup,mail@example.com"], "accounts.csv");
  await assert.rejects(readSpreadsheet(file), SpreadsheetInputError);
});

test("CSV exports neutralize formula-like values and quote cells", () => {
  const csv = createCsvContent(["Nama", "NIS"], [["=1+1", 'Siswa "Satu", A']]);
  assert.equal(csv, '\uFEFF"Nama","NIS"\r\n"\'=1+1","Siswa ""Satu"", A"');
});
