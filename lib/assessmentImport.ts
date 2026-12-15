import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { mapSpreadsheetRows, readSpreadsheet, SpreadsheetInputError } from "@/lib/spreadsheetImport";

export type ImportedAssessmentQuestion = {
  type: "PILIHAN_GANDA" | "CHECKBOX" | "ESSAY";
  prompt: string;
  options: Array<{ label: string; text: string; correct: boolean }>;
};

export type ImportedAssessment = {
  title: string;
  type: "UJIAN" | "KUIS";
  subjectName: string | null;
  classNames: string[];
  durationMinutes: number | null;
  publishedAt: Date | null;
  deadlineAt: Date | null;
  description: string | null;
  questions: ImportedAssessmentQuestion[];
};

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_CHARS = 500_000;
const MAX_QUESTIONS = 250;
const OPTION_LABELS = "ABCDEFGHIJ".split("");

const assessmentHeaders = {
  title: ["judul", "judul asesmen", "nama asesmen"],
  type: ["tipe", "tipe asesmen", "jenis asesmen"],
  subject: ["mata pelajaran", "mapel", "nama mapel"],
  classes: ["kelas target", "kelas", "target kelas"],
  duration: ["durasi menit", "durasi"],
  publishedAt: ["waktu publikasi", "published at"],
  deadlineAt: ["deadline", "batas waktu"],
  description: ["instruksi", "deskripsi"],
  questionType: ["tipe soal", "jenis soal"],
  question: ["pertanyaan", "soal"],
  correct: ["kunci jawaban", "kunci"],
  ...Object.fromEntries(OPTION_LABELS.map((label) => [`option${label}`, [`opsi ${label}`, `option ${label}`, `pilihan ${label}`, label]])),
};

type SpreadsheetRow = { rowNumber: number; values: Record<string, string> };

function required(value: string, label: string, maxLength: number) {
  const result = value.trim();
  if (!result || result.length > maxLength) {
    throw new SpreadsheetInputError(`${label} wajib diisi (maksimal ${maxLength} karakter).`);
  }
  return result;
}

function assessmentType(value: string): "UJIAN" | "KUIS" {
  const normalized = value.trim().toLocaleUpperCase("id-ID");
  if (["UJIAN", "EXAM"].includes(normalized)) return "UJIAN";
  if (["KUIS", "QUIZ"].includes(normalized)) return "KUIS";
  throw new SpreadsheetInputError("Tipe asesmen harus UJIAN atau KUIS.");
}

function questionType(value: string): ImportedAssessmentQuestion["type"] {
  const normalized = value.trim().toLocaleUpperCase("id-ID").replace(/[\s-]+/g, "_");
  if (["PILIHAN_GANDA", "PILIHAN_GANDA_TUNGGAL", "PG", "MULTIPLE_CHOICE"].includes(normalized)) return "PILIHAN_GANDA";
  if (["CHECKBOX", "PILIHAN_GANDA_KOMPLEKS", "MULTIPLE_SELECT"].includes(normalized)) return "CHECKBOX";
  if (["ESSAY", "ESAI"].includes(normalized)) return "ESSAY";
  throw new SpreadsheetInputError("Tipe soal harus PILIHAN_GANDA, CHECKBOX, atau ESSAY.");
}

function optionalDate(value: string, label: string) {
  const text = value.trim();
  if (!text || text === "—" || text === "-") return null;
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) throw new SpreadsheetInputError(`${label} harus berupa tanggal ISO yang valid.`);
  return date;
}

function parseQuestion(
  typeValue: string,
  promptValue: string,
  optionValues: string[],
  correctValue: string,
): ImportedAssessmentQuestion {
  const type = questionType(typeValue);
  const prompt = required(promptValue, "Pertanyaan", 5000);
  if (type === "ESSAY") {
    if (optionValues.some((option) => option.trim()) || correctValue.trim()) {
      throw new SpreadsheetInputError("Soal ESSAY tidak boleh memiliki opsi atau kunci pilihan.");
    }
    return { type, prompt, options: [] };
  }

  const options = optionValues
    .map((text, index) => ({ label: OPTION_LABELS[index], text: text.trim() }))
    .filter((option) => option.text);
  if (options.length < 2) throw new SpreadsheetInputError("Soal pilihan harus memiliki minimal dua opsi.");
  if (options.some((option, index) => option.label !== OPTION_LABELS[index])) {
    throw new SpreadsheetInputError("Opsi harus berurutan mulai dari A tanpa kolom opsi yang kosong di tengah.");
  }
  if (options.some((option) => option.text.length > 2000)) {
    throw new SpreadsheetInputError("Teks opsi maksimal 2000 karakter.");
  }

  const correctLabels = [...new Set(correctValue.toUpperCase().split(/[,;| ]+/).map((value) => value.trim()).filter(Boolean))];
  if (correctLabels.some((label) => !options.some((option) => option.label === label))) {
    throw new SpreadsheetInputError("Kunci jawaban harus memakai label opsi yang tersedia (contoh: A atau A,C).");
  }
  if (type === "PILIHAN_GANDA" && correctLabels.length !== 1) {
    throw new SpreadsheetInputError("PILIHAN_GANDA wajib memiliki tepat satu kunci jawaban.");
  }
  if (type === "CHECKBOX" && correctLabels.length < 1) {
    throw new SpreadsheetInputError("CHECKBOX wajib memiliki minimal satu kunci jawaban.");
  }
  return {
    type,
    prompt,
    options: options.map((option) => ({ ...option, correct: correctLabels.includes(option.label) })),
  };
}

function getMetadata(rows: SpreadsheetRow[]): ImportedAssessment {
  const first = rows.find((row) => row.values.title || row.values.question);
  if (!first) throw new SpreadsheetInputError("Tidak ada baris asesmen.");

  const metadataFields = ["title", "type", "subject", "classes", "duration", "publishedAt", "deadlineAt", "description"] as const;
  const metadata: Record<(typeof metadataFields)[number], string> = {
    title: "",
    type: "",
    subject: "",
    classes: "",
    duration: "",
    publishedAt: "",
    deadlineAt: "",
    description: "",
  };
  for (const field of metadataFields) {
    const values = rows
      .map((row) => ({ rowNumber: row.rowNumber, value: row.values[field]?.trim() || "" }))
      .filter((entry) => entry.value);
    const distinct = new Set(values.map(({ value }) => value));
    if (distinct.size > 1) {
      throw new SpreadsheetInputError(`Data ${field} harus konsisten pada semua baris (baris ${values[1].rowNumber}).`);
    }
    metadata[field] = values[0]?.value || "";
  }

  const title = required(metadata.title, "Judul asesmen", 255);
  const type = assessmentType(metadata.type);
  const classNames = required(metadata.classes, "Kelas target", 1000)
    .split(";")
    .map((name) => name.trim())
    .filter(Boolean);
  if (!classNames.length || classNames.length > 50) {
    throw new SpreadsheetInputError("Target harus memuat 1 sampai 50 nama kelas, dipisahkan dengan titik koma.");
  }
  const uniqueClassNames = [...new Map(classNames.map((name) => [name.toLocaleLowerCase("id-ID"), name])).values()];

  const durationText = metadata.duration;
  const durationMinutes = durationText ? Number(durationText) : null;
  if (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 600)) {
    throw new SpreadsheetInputError("Durasi harus bilangan bulat antara 1 sampai 600 menit.");
  }

  const publishedAt = optionalDate(metadata.publishedAt, "Waktu publikasi");
  const deadlineAt = optionalDate(metadata.deadlineAt, "Deadline");
  if (publishedAt && deadlineAt && deadlineAt < publishedAt) {
    throw new SpreadsheetInputError("Deadline harus setelah waktu publikasi.");
  }

  return {
    title,
    type,
    subjectName: metadata.subject || null,
    classNames: uniqueClassNames,
    durationMinutes,
    publishedAt,
    deadlineAt,
    description: metadata.description.slice(0, 20_000) || null,
    questions: [],
  };
}

function parseSpreadsheet(matrix: string[][]): ImportedAssessment {
  const rows = mapSpreadsheetRows(matrix, assessmentHeaders);
  const assessment = getMetadata(rows);
  const questions: ImportedAssessmentQuestion[] = [];
  for (const row of rows) {
    if (!row.values.question?.trim()) continue;
    try {
      questions.push(parseQuestion(
        row.values.questionType || "",
        row.values.question || "",
        OPTION_LABELS.map((label) => row.values[`option${label}`] || ""),
        row.values.correct || "",
      ));
    } catch (error) {
      if (error instanceof SpreadsheetInputError) {
        throw new SpreadsheetInputError(`Baris ${row.rowNumber}: ${error.message}`);
      }
      throw error;
    }
    if (questions.length > MAX_QUESTIONS) {
      throw new SpreadsheetInputError(`Maksimal ${MAX_QUESTIONS} soal per asesmen.`);
    }
  }
  if (!questions.length) throw new SpreadsheetInputError("File harus berisi minimal satu soal.");
  return { ...assessment, questions };
}

function decodeField(value: string) {
  return value.replace(/\\n/g, "\n").replace(/\\\\/g, "\\");
}

function parseTextDocument(text: string): ImportedAssessment {
  if (!text.trim()) throw new SpreadsheetInputError("Dokumen tidak berisi teks yang bisa dibaca.");
  const metadata: Record<string, string> = {};
  const questionBlocks: Array<{ type: string; values: Record<string, string> }> = [];
  const metadataNames: Record<string, string> = {
    judul: "title",
    tipe: "type",
    "mata pelajaran": "subject",
    mapel: "subject",
    kelas: "classes",
    "durasi menit": "duration",
    "waktu publikasi": "publishedAt",
    deadline: "deadlineAt",
    instruksi: "description",
  };
  let current: { type: string; values: Record<string, string> } | null = null;
  let lastField: { values: Record<string, string>; key: string } | null = null;
  for (const rawLine of text.replace(/\r/g, "\n").replace(/\f/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^--\s+\d+\s+of\s+\d+\s+--$/i.test(line)) continue;
    const questionHeader = /^\[SOAL\s+(PILIHAN_GANDA|CHECKBOX|ESSAY)\]$/i.exec(line);
    if (questionHeader) {
      current = { type: questionHeader[1], values: {} };
      questionBlocks.push(current);
      lastField = null;
      continue;
    }
    const separator = line.indexOf(":");
    if (separator < 0) {
      if (lastField) lastField.values[lastField.key] += ` ${decodeField(line)}`;
      continue;
    }
    const key = line.slice(0, separator).trim().toLocaleLowerCase("id-ID");
    const value = decodeField(line.slice(separator + 1).trim());
    if (current) {
      const fieldKey = key === "kunci jawaban" ? "kunci" : key;
      if (["pertanyaan", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "kunci"].includes(fieldKey)) {
        current.values[fieldKey] = value;
        lastField = { values: current.values, key: fieldKey };
      }
    } else if (metadataNames[key]) {
      const fieldKey = metadataNames[key];
      metadata[fieldKey] = value;
      lastField = { values: metadata, key: fieldKey };
    }
  }

  const rows: SpreadsheetRow[] = [{
    rowNumber: 1,
    values: {
      title: metadata.title || "",
      type: metadata.type || "",
      subject: metadata.subject || "",
      classes: metadata.classes || "",
      duration: metadata.duration || "",
      publishedAt: metadata.publishedAt || "",
      deadlineAt: metadata.deadlineAt || "",
      description: metadata.description || "",
    },
  }];
  const assessment = getMetadata(rows);
  assessment.questions = questionBlocks.map((block, index) => {
    const values = block.values;
    const optionValues = OPTION_LABELS.map((label) => values[label.toLowerCase()] || "");
    try {
      return parseQuestion(block.type, values.pertanyaan || "", optionValues, values.kunci || "");
    } catch (error) {
      if (error instanceof SpreadsheetInputError) {
        throw new SpreadsheetInputError(`Soal ${index + 1}: ${error.message}`);
      }
      throw error;
    }
  });
  if (!assessment.questions.length) throw new SpreadsheetInputError("Dokumen tidak memuat blok soal dengan format yang dikenali.");
  if (assessment.questions.length > MAX_QUESTIONS) throw new SpreadsheetInputError(`Maksimal ${MAX_QUESTIONS} soal per asesmen.`);
  return assessment;
}

export async function readAssessmentImport(file: File): Promise<ImportedAssessment> {
  if (!file.size || file.size > MAX_FILE_BYTES) {
    throw new SpreadsheetInputError("File asesmen harus berisi data dan maksimal 5 MB.");
  }
  const extension = file.name.toLowerCase().split(".").pop();
  const buffer = Buffer.from(await file.arrayBuffer());
  if (extension === "xlsx") {
    if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new SpreadsheetInputError("Isi file .xlsx tidak valid.");
    }
    return parseSpreadsheet(await readSpreadsheet(file));
  }

  if (extension === "docx") {
    if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new SpreadsheetInputError("Isi file .docx tidak valid.");
    }
    try {
      const result = await mammoth.extractRawText({ buffer });
      if (result.value.length > MAX_TEXT_CHARS) throw new SpreadsheetInputError("Teks dokumen terlalu panjang.");
      return parseTextDocument(result.value);
    } catch (error) {
      if (error instanceof SpreadsheetInputError) throw error;
      throw new SpreadsheetInputError("Dokumen Word rusak atau formatnya tidak didukung.");
    }
  }

  if (extension === "pdf") {
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new SpreadsheetInputError("Isi file .pdf tidak valid.");
    }
    const parser = new PDFParse({ data: buffer });
    try {
      const info = await parser.getInfo();
      if (info.total > 30) throw new SpreadsheetInputError("Maksimal 30 halaman PDF per asesmen.");
      const result = await parser.getText();
      if (result.text.length > MAX_TEXT_CHARS) throw new SpreadsheetInputError("Teks PDF terlalu panjang.");
      return parseTextDocument(result.text);
    } catch (error) {
      if (error instanceof SpreadsheetInputError) throw error;
      throw new SpreadsheetInputError("PDF tidak terbaca. Gunakan PDF teks (bukan scan gambar) dengan template Lumina.");
    } finally {
      await parser.destroy();
    }
  }

  throw new SpreadsheetInputError("Pilih file .xlsx, .docx, atau PDF teks.");
}
