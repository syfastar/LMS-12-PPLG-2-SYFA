"use client";

import { downloadDocx } from "@/components/docxDownload";
import { downloadXlsx } from "@/components/xlsxDownload";

export type ExportQuestion = {
  type: "PILIHAN_GANDA" | "CHECKBOX" | "ESSAY";
  prompt: string;
  options: Array<{ text: string; correct: boolean }>;
};

export type AssessmentPackage = {
  title: string;
  type: "UJIAN" | "KUIS";
  subject: string;
  classes: string[];
  durationMinutes: number | null;
  publishedAt: string | null;
  deadlineAt: string | null;
  description: string;
  questions: ExportQuestion[];
};

export const ASSESSMENT_IMPORT_HEADERS = [
  "Judul Asesmen",
  "Tipe",
  "Mata Pelajaran",
  "Kelas Target",
  "Durasi Menit",
  "Waktu Publikasi",
  "Deadline",
  "Instruksi",
  "Tipe Soal",
  "Pertanyaan",
  ...Array.from({ length: 10 }, (_, index) => `Opsi ${String.fromCharCode(65 + index)}`),
  "Kunci Jawaban",
];

function filePart(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "asesmen";
}

function encodeField(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n");
}

function typeLabel(value: ExportQuestion["type"]) {
  return value === "PILIHAN_GANDA"
    ? "PILIHAN_GANDA"
    : value === "CHECKBOX"
      ? "CHECKBOX"
      : "ESSAY";
}

export function assessmentDocumentLines(assessment: AssessmentPackage, includeKeys: boolean) {
  const lines = [
    "[ASESMEN]",
    `Judul: ${encodeField(assessment.title)}`,
    `Tipe: ${assessment.type}`,
    `Mata Pelajaran: ${encodeField(assessment.subject || "")}`,
    `Kelas: ${encodeField(assessment.classes.join("; "))}`,
    `Durasi Menit: ${assessment.durationMinutes ?? ""}`,
    `Waktu Publikasi: ${assessment.publishedAt || ""}`,
    `Deadline: ${assessment.deadlineAt || ""}`,
    `Instruksi: ${encodeField(assessment.description)}`,
  ];

  assessment.questions.forEach((question) => {
    lines.push("", `[SOAL ${typeLabel(question.type)}]`, `Pertanyaan: ${encodeField(question.prompt)}`);
    question.options.forEach((option, index) => {
      lines.push(`${String.fromCharCode(65 + index)}: ${encodeField(option.text)}`);
    });
    if (includeKeys && question.type !== "ESSAY") {
      const correct = question.options
        .map((option, index) => option.correct ? String.fromCharCode(65 + index) : "")
        .filter(Boolean)
        .join(", ");
      lines.push(`Kunci: ${correct}`);
    }
  });
  return lines;
}

export default function AssessmentPackageExport({
  assessment,
  includeKeys,
}: {
  assessment: AssessmentPackage;
  includeKeys: boolean;
}) {
  function printPackage() {
    const cleanup = () => delete document.body.dataset.printTarget;
    document.body.dataset.printTarget = "assessment-package";
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
  }

  function exportExcel() {
    const questions = assessment.questions.length ? assessment.questions : [{
      type: "ESSAY" as const,
      prompt: "",
      options: [],
    }];
    downloadXlsx(
      `asesmen-${filePart(assessment.title)}.xlsx`,
      ASSESSMENT_IMPORT_HEADERS,
      questions.map((question) => [
        assessment.title,
        assessment.type,
        assessment.subject,
        assessment.classes.join("; "),
        assessment.durationMinutes,
        assessment.publishedAt,
        assessment.deadlineAt,
        assessment.description,
        question.type,
        question.prompt,
        ...Array.from({ length: 10 }, (_, index) => question.options[index]?.text || ""),
        includeKeys && question.type !== "ESSAY"
          ? question.options.map((option, index) => option.correct ? String.fromCharCode(65 + index) : "").filter(Boolean).join(", ")
          : "",
      ]),
    );
  }

  function exportWord() {
    downloadDocx(
      `asesmen-${filePart(assessment.title)}.docx`,
      assessmentDocumentLines(assessment, includeKeys),
    );
  }

  return (
    <section className="space-y-4 rounded-xl border bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="font-semibold">Ekspor Paket Asesmen</h2>
          <p className="text-sm text-gray-500">Termasuk pengaturan, soal, opsi, dan kunci (untuk role pengelola).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportExcel} disabled={assessment.questions.length === 0} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Excel (.xlsx)</button>
          <button type="button" onClick={exportWord} disabled={assessment.questions.length === 0} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Word (.docx)</button>
          <button type="button" onClick={printPackage} disabled={assessment.questions.length === 0} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Cetak / Simpan PDF</button>
        </div>
      </div>
      <div id="assessment-package-print" className="space-y-4">
        <div className="assessment-structured hidden print:block">
          {assessmentDocumentLines(assessment, includeKeys).map((line, index) => <p key={index}>{line || "\u00a0"}</p>)}
        </div>
        <h2 className="hidden text-lg font-semibold print:hidden">{assessment.title} — {assessment.type}</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-2 print:hidden">
          <div><dt className="font-medium">Mapel</dt><dd>{assessment.subject || "—"}</dd></div>
          <div><dt className="font-medium">Kelas</dt><dd>{assessment.classes.join(", ") || "—"}</dd></div>
          <div><dt className="font-medium">Durasi</dt><dd>{assessment.durationMinutes ? `${assessment.durationMinutes} menit` : "Tanpa batas waktu"}</dd></div>
          <div><dt className="font-medium">Publikasi / Deadline</dt><dd>{assessment.publishedAt || "—"} / {assessment.deadlineAt || "—"}</dd></div>
          <div className="sm:col-span-2"><dt className="font-medium">Instruksi</dt><dd className="whitespace-pre-wrap">{assessment.description || "—"}</dd></div>
        </dl>
        <div className="space-y-3 print:hidden">
          {assessment.questions.map((question, index) => (
            <article key={`${index}-${question.prompt}`} className="rounded-lg border p-3">
              <p className="font-medium">{index + 1}. {question.prompt}</p>
              <p className="text-xs text-gray-500">{question.type}</p>
              {question.options.map((option, optionIndex) => (
                <p key={optionIndex} className="ml-3 text-sm">
                  {String.fromCharCode(65 + optionIndex)}. {option.text}
                  {includeKeys && option.correct && <strong> ✓</strong>}
                </p>
              ))}
            </article>
          ))}
          {assessment.questions.length === 0 && <p className="text-sm text-gray-500">Belum ada soal.</p>}
        </div>
      </div>
      <style>{`
        @media print {
          body[data-print-target="assessment-package"] * { visibility: hidden !important; }
          body[data-print-target="assessment-package"] #assessment-package-print,
          body[data-print-target="assessment-package"] #assessment-package-print * { visibility: visible !important; }
          body[data-print-target="assessment-package"] #assessment-package-print { position: absolute; inset: 0 auto auto 0; width: 100%; padding: 18px; }
          #assessment-package-print article { break-inside: avoid; border: 1px solid #888; margin: 8px 0; padding: 8px; }
          #assessment-package-print .assessment-structured { display: block !important; white-space: pre-wrap; font: 10pt/1.35 Arial, sans-serif; }
          #assessment-package-print .assessment-structured p { margin: 0 0 3px; }
        }
      `}</style>
    </section>
  );
}
