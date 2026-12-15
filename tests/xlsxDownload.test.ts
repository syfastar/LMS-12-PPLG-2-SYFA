import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { createXlsxBytes } from "../components/xlsxDownload";
import { readSpreadsheet } from "../lib/spreadsheetImport";

test("XLSX export creates a readable workbook with safe text cells and numeric scores", async () => {
  const bytes = createXlsxBytes(["Nama", "NIS", "Nilai"], [["<Siswa>", "00123", 88.5]]);
  const workbook = unzipSync(bytes);
  const sheet = strFromU8(workbook["xl/worksheets/sheet1.xml"]);

  assert.match(sheet, /&lt;Siswa&gt;/);
  assert.match(sheet, /00123/);
  assert.match(sheet, /<c r="C2" t="n"><v>88\.5<\/v><\/c>/);
  assert.ok(workbook["xl/workbook.xml"]);
  assert.deepEqual(
    await readSpreadsheet(new File([bytes], "hasil.xlsx")),
    [["Nama", "NIS", "Nilai"], ["<Siswa>", "00123", "88.5"]],
  );
});
