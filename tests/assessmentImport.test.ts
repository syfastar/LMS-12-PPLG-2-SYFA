import assert from "node:assert/strict";
import { test } from "node:test";
import { createDocxBytes } from "../components/docxDownload";
import { createXlsxBytes } from "../components/xlsxDownload";
import { readAssessmentImport } from "../lib/assessmentImport";

const headers = [
  "Judul Asesmen", "Tipe", "Mata Pelajaran", "Kelas Target", "Durasi Menit",
  "Waktu Publikasi", "Deadline", "Instruksi", "Tipe Soal", "Pertanyaan",
  "Opsi A", "Opsi B", "Opsi C", "Kunci Jawaban",
];
const documentLines = [
  "[ASESMEN]",
  "Judul: Ujian Bahasa",
  "Tipe: UJIAN",
  "Mata Pelajaran: Bahasa Indonesia",
  "Kelas: X PPLG 1",
  "Durasi Menit: 60",
  "Waktu Publikasi:",
  "Deadline:",
  "Instruksi: Pilih jawaban benar",
  "",
  "[SOAL PILIHAN_GANDA]",
  "Pertanyaan: Pilih huruf vokal",
  "A: A",
  "B: B",
  "Kunci: A",
];

test("Excel assessment import maps metadata, options, and answer keys", async () => {
  const file = new File([
    createXlsxBytes(headers, [[
      "Ujian Bahasa", "UJIAN", "Bahasa Indonesia", "X PPLG 1", 60, "", "",
      "Pilih jawaban benar", "PILIHAN_GANDA", "Pilih huruf vokal", "A", "B", "", "A",
    ]]),
  ], "asesmen.xlsx");

  const result = await readAssessmentImport(file);
  assert.equal(result.title, "Ujian Bahasa");
  assert.equal(result.questions[0].options[0].correct, true);
  assert.equal(result.questions[0].options[1].correct, false);
});

test("Word assessment export format can be imported without losing keys", async () => {
  const file = new File([createDocxBytes(documentLines)], "asesmen.docx");
  const result = await readAssessmentImport(file);

  assert.equal(result.classNames[0], "X PPLG 1");
  assert.equal(result.questions[0].type, "PILIHAN_GANDA");
  assert.equal(result.questions[0].options[0].correct, true);
});

test("PDF text assessment format can be imported", async () => {
  const bytes = createTextPdf(documentLines);
  const file = new File([bytes], "asesmen.pdf");
  const result = await readAssessmentImport(file);

  assert.equal(result.title, "Ujian Bahasa");
  assert.equal(result.questions.length, 1);
});

function createTextPdf(lines: string[]) {
  const content = [
    "BT",
    "/F1 10 Tf",
    "50 780 Td",
    ...lines.flatMap((line) => [`(${escapePdf(line)}) Tj`, "0 -16 Td"]),
    "ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf);
}

function escapePdf(value: string) {
  return value.replace(/[\\()]/g, "\\$&");
}
