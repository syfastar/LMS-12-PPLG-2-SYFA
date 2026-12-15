"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type QuestionType = "PILIHAN_GANDA" | "CHECKBOX" | "ESSAY";
type QuestionOption = { id: string; teks: string; isBenar: boolean };
type Question = {
  id: string;
  urutan: number;
  tipe: QuestionType;
  pertanyaan: string;
  opsi: QuestionOption[];
};

const initialOptions = () => [
  { teks: "", isBenar: true },
  { teks: "", isBenar: false },
  { teks: "", isBenar: false },
  { teks: "", isBenar: false },
];

export default function AssessmentQuestionManager({
  assessmentId,
  initialQuestions,
}: {
  assessmentId: string;
  initialQuestions: Question[];
}) {
  const router = useRouter();
  const [questions, setQuestions] = useState(initialQuestions);
  const [type, setType] = useState<QuestionType>("PILIHAN_GANDA");
  const [options, setOptions] = useState(initialOptions);
  const [open, setOpen] = useState(questions.length === 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function setCorrectOption(index: number, checked: boolean) {
    setOptions((current) => current.map((option, optionIndex) => ({
      ...option,
      isBenar: type === "PILIHAN_GANDA" ? optionIndex === index : optionIndex === index ? checked : option.isBenar,
    })));
  }

  async function addQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const pertanyaan = String(new FormData(form).get("pertanyaan") || "").trim();
    const opsi = type === "ESSAY"
      ? []
      : options.map((option) => ({ ...option, teks: option.teks.trim() }));

    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/asesmen/${assessmentId}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipe: type, pertanyaan, opsi }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Soal gagal disimpan.");
      const createdQuestion = result.question as Question;
      setQuestions((current) => [...current, createdQuestion]);
      setOptions(initialOptions());
      form.reset();
      setType("PILIHAN_GANDA");
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Soal gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Editor Asesmen</p>
          <h2 className="mt-1 text-lg font-semibold">Daftar Soal <span className="text-sm font-normal text-gray-500 dark:text-gray-400">({questions.length})</span></h2>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark"
        >
          {open ? "Tutup Form" : "+ Tambah Soal"}
        </button>
      </div>

      {open && (
        <form onSubmit={addQuestion} className="space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-900">
          <label className="block text-sm font-medium">
            Tipe Soal
            <select value={type} onChange={(event) => setType(event.target.value as QuestionType)} className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2.5 dark:border-gray-600 dark:bg-gray-800">
              <option value="PILIHAN_GANDA">Pilihan Ganda</option>
              <option value="CHECKBOX">Checkbox (lebih dari satu jawaban benar)</option>
              <option value="ESSAY">Esai</option>
            </select>
          </label>
          <label className="block text-sm font-medium">
            Pertanyaan
            <textarea name="pertanyaan" required maxLength={10000} rows={4} className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-3 dark:border-gray-600 dark:bg-gray-800" />
          </label>

          {type !== "ESSAY" && (
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">
                Opsi Jawaban <span className="font-normal text-gray-500 dark:text-gray-400">— tandai jawaban yang benar</span>
              </legend>
              {options.map((option, index) => (
                <div key={index} className="flex items-center gap-3">
                  <input
                    type={type === "PILIHAN_GANDA" ? "radio" : "checkbox"}
                    name="correct-option"
                    checked={option.isBenar}
                    onChange={(event) => setCorrectOption(index, event.target.checked)}
                    aria-label={`Tandai opsi ${index + 1} sebagai jawaban benar`}
                    className="h-4 w-4 accent-brand"
                  />
                  <input
                    value={option.teks}
                    onChange={(event) => setOptions((current) => current.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, teks: event.target.value } : item,
                    ))}
                    required
                    maxLength={5000}
                    aria-label={`Teks opsi ${index + 1}`}
                    placeholder={`Opsi ${String.fromCharCode(65 + index)}`}
                    className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white p-2.5 dark:border-gray-600 dark:bg-gray-800"
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setOptions((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      className="text-sm text-red-600 hover:text-red-800"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                disabled={options.length >= 20}
                onClick={() => setOptions((current) => [...current, { teks: "", isBenar: false }])}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-gray-600"
              >
                + Tambah Opsi
              </button>
            </fieldset>
          )}

          {error && <p role="alert" className="text-sm text-status-pending">{error}</p>}
          <button disabled={saving} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
            {saving ? "Menyimpan..." : "Simpan Soal"}
          </button>
        </form>
      )}

      {questions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500 dark:border-gray-600 dark:text-gray-400">
          Belum ada soal. Tambahkan soal agar asesmen dapat dikerjakan siswa.
        </p>
      ) : (
        <ol className="space-y-3">
          {questions.map((question) => (
            <li key={question.id} className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-brand">
                  Soal {question.urutan} · {question.tipe.replace("_", " ")}
                </span>
              </div>
              <p className="mt-2 font-medium">{question.pertanyaan}</p>
              {question.opsi.length > 0 && (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {question.opsi.map((option) => (
                    <li key={option.id} className={`rounded-lg border px-3 py-2 text-sm ${option.isBenar ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900"}`}>
                      {option.teks}{option.isBenar && <span className="ml-2 text-xs font-semibold">Benar</span>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
