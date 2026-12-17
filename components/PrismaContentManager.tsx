"use client";

import { FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ASSESSMENT_IMPORT_HEADERS, assessmentDocumentLines, type AssessmentPackage } from "@/components/AssessmentPackageExport";
import { downloadDocx } from "@/components/docxDownload";
import { downloadXlsx } from "@/components/xlsxDownload";

type Option = { id: string; label: string };
type Resource = "materi" | "tugas" | "asesmen";

export default function PrismaContentManager({
  resource,
  classes,
  subjects,
  teacherAssignments,
  mapelRequired,
  initialClassIds = [],
  initialMapelId = "",
  initialAssessmentType = "UJIAN",
  onCreated,
}: {
  resource: Resource;
  classes: Option[];
  subjects: Option[];
  teacherAssignments: Array<{ kelasId: string; mapelId: string }>;
  mapelRequired: boolean;
  initialClassIds?: string[];
  initialMapelId?: string;
  initialAssessmentType?: "KUIS" | "UJIAN";
  onCreated?: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [attachmentMode, setAttachmentMode] = useState<"LINK" | "FILE">("LINK");
  const [deadlineMode, setDeadlineMode] = useState<"NONE" | "DATE" | "DURATION">("NONE");
  const [deadlineDuration, setDeadlineDuration] = useState("");
  const [selectedMapelId, setSelectedMapelId] = useState(initialMapelId);
  const [selectedClassIds, setSelectedClassIds] = useState(initialClassIds);
  const [assessmentType, setAssessmentType] = useState<"KUIS" | "UJIAN">(initialAssessmentType);
  const classSelectRef = useRef<HTMLSelectElement>(null);
  const availableClasses = teacherAssignments.length
    ? classes.filter((kelas) => teacherAssignments.some((assignment) =>
        assignment.kelasId === kelas.id && assignment.mapelId === selectedMapelId,
      ))
    : classes;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setMessage("");
    const formData = new FormData(form);
    const classSelect = form.elements.namedItem("kelasIds") as HTMLSelectElement | null;
    const publishedAt = String(formData.get("publishedAt") || "");
    const deadlineAt = String(formData.get("deadlineAt") || "");
    const deadlineDurationMinutes = deadlineMode === "DURATION" ? deadlineDuration : "";
    if (classSelect) {
      formData.delete("kelasIds");
      selectedClassIds.forEach((value) => formData.append("kelasIds", value));
    }
    formData.set("publishedAt", publishedAt ? new Date(publishedAt).toISOString() : "");
    formData.set("deadlineAt", deadlineMode === "DATE" && deadlineAt ? new Date(deadlineAt).toISOString() : "");
    formData.set("deadlineDurationMinutes", deadlineMode === "DURATION" ? deadlineDurationMinutes : "");
    if (resource === "materi" || resource === "tugas") {
      formData.set("attachmentType", attachmentMode);
      if (attachmentMode === "FILE") formData.delete("attachmentUrl");
      else formData.delete("file");
    }

    try {
      const response = await fetch(`/api/admin/content/${resource}`, {
        method: "POST",
        body: formData,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Konten gagal dibuat.");
      form.reset();
      setAttachmentMode("LINK");
      setDeadlineMode("NONE");
      setDeadlineDuration("");
      setSelectedMapelId("");
      setSelectedClassIds(initialClassIds);
      setAssessmentType(initialAssessmentType);
      setMessage(`${resource === "materi" ? "Materi" : resource === "tugas" ? "Tugas" : "Asesmen"} berhasil dibuat.`);
      router.refresh();
      onCreated?.();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Konten gagal dibuat.");
    } finally {
      setSaving(false);
    }
  }

  async function importAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setImporting(true);
    setImportError("");
    try {
      const response = await fetch("/api/admin/asesmen/import", {
        method: "POST",
        body: new FormData(form),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Impor asesmen gagal.");
      const portal = window.location.pathname.split("/")[1];
      router.push(`/${portal}/asesmen/${result.assessment.id}`);
      router.refresh();
    } catch (caught) {
      setImportError(caught instanceof Error ? caught.message : "Impor asesmen gagal.");
    } finally {
      setImporting(false);
    }
  }

  function getImportTemplate() {
    const sample: AssessmentPackage = {
      title: "Ganti dengan judul asesmen",
      type: "UJIAN",
      subject: "Nama mapel persis seperti di sistem",
      classes: ["Nama kelas persis seperti di sistem"],
      durationMinutes: 60,
      publishedAt: null,
      deadlineAt: null,
      description: "Ganti dengan instruksi",
      questions: [{
        type: "PILIHAN_GANDA",
        prompt: "Ganti dengan pertanyaan",
        options: [
          { text: "Opsi benar", correct: true },
          { text: "Opsi lain", correct: false },
        ],
      }],
    };
    return sample;
  }

  function downloadExcelTemplate() {
    const sample = getImportTemplate();
    downloadXlsx("template-impor-asesmen.xlsx", ASSESSMENT_IMPORT_HEADERS, [[
      sample.title, sample.type, sample.subject, sample.classes.join("; "),
      sample.durationMinutes, "", "", sample.description, "PILIHAN_GANDA",
      sample.questions[0].prompt, "Opsi benar", "Opsi lain",
      ...Array(8).fill(""), "A",
    ]]);
  }

  function downloadWordTemplate() {
    downloadDocx("template-impor-asesmen.docx", assessmentDocumentLines(getImportTemplate(), true));
  }

  return (
    <>
    <form onSubmit={submit} className={`mb-6 grid gap-3 rounded-xl border bg-white p-5 md:grid-cols-2 ${onCreated ? "mb-0 border-0 p-0 shadow-none" : ""}`}>
      <h2 className="font-semibold md:col-span-2">Buat {resource === "materi" ? "Materi" : resource === "tugas" ? "Tugas" : "Asesmen"}</h2>
      <label className="text-sm">Judul
        <input name="judul" required maxLength={255} className="mt-1 w-full rounded-lg border p-2" />
      </label>
      <label className="text-sm">Mata Pelajaran
        <select
          name="mapelId"
          value={selectedMapelId}
          required={mapelRequired}
          onChange={(event) => {
            setSelectedMapelId(event.target.value);
            const allowed = teacherAssignments
              .filter((assignment) => assignment.mapelId === event.target.value)
              .map((assignment) => assignment.kelasId);
            setSelectedClassIds((current) => current.filter((id) => allowed.includes(id)));
          }}
          className="mt-1 w-full rounded-lg border p-2"
        >
          <option value="">{mapelRequired ? "Pilih mapel" : "Pilih mapel (opsional)"}</option>
          {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}
        </select>
      </label>
      {resource === "materi" && <>
        <label className="text-sm">Sumber materi
          <select value={attachmentMode} onChange={(event) => setAttachmentMode(event.target.value as "LINK" | "FILE")} className="mt-1 w-full rounded-lg border p-2">
            <option value="FILE">Pilih file</option><option value="LINK">Tautan</option>
          </select>
        </label>
        {attachmentMode === "FILE" ? (
          <label className="text-sm">Pilih file (maksimal 4 MB)
            <input name="file" type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip,.rar,.jpg,.jpeg,.png,.gif,.webp" className="mt-1 block w-full rounded-lg border p-2" />
          </label>
        ) : (
          <label className="text-sm">Tautan materi (HTTPS)
            <input name="attachmentUrl" type="url" required maxLength={1000} placeholder="https://..." className="mt-1 w-full rounded-lg border p-2" />
          </label>
        )}
      </>}
      {resource === "tugas" && <>
        <label className="text-sm">Lampiran tugas
          <select value={attachmentMode} onChange={(event) => setAttachmentMode(event.target.value as "LINK" | "FILE")} className="mt-1 w-full rounded-lg border p-2">
            <option value="LINK">Tautan</option><option value="FILE">Pilih file</option>
          </select>
        </label>
        {attachmentMode === "FILE" ? (
          <label className="text-sm">Pilih file lampiran (opsional, maksimal 4 MB)
            <input name="file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip,.rar,.jpg,.jpeg,.png,.gif,.webp" className="mt-1 block w-full rounded-lg border p-2" />
          </label>
        ) : (
          <label className="text-sm">Tautan lampiran (opsional, HTTPS)
            <input name="attachmentUrl" type="url" maxLength={1000} placeholder="https://..." className="mt-1 w-full rounded-lg border p-2" />
          </label>
        )}
      </>}
      {resource === "asesmen" && <>
        <label className="text-sm">Tipe
          <select name="tipe" required value={assessmentType} onChange={(event) => setAssessmentType(event.target.value as "KUIS" | "UJIAN")} className="mt-1 w-full rounded-lg border p-2"><option value="UJIAN">Ujian</option><option value="KUIS">Kuis</option></select>
        </label>
        <label className="text-sm">Durasi (menit, opsional)
          <input name="durasiMenit" type="number" min={1} max={600} className="mt-1 w-full rounded-lg border p-2" />
        </label>
      </>}
      {resource !== "materi" && <>
        <label className="text-sm">Waktu publikasi (kosong = terbit sekarang)
          <input name="publishedAt" type="datetime-local" className="mt-1 w-full rounded-lg border p-2" />
        </label>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          <label>Jenis deadline
            <select value={deadlineMode} onChange={(event) => setDeadlineMode(event.target.value as "NONE" | "DATE" | "DURATION")} className="mt-1 w-full rounded-lg border p-2">
              <option value="NONE">Tidak ada deadline</option>
              <option value="DATE">Tanggal & waktu</option>
              <option value="DURATION">Durasi setelah dibuka</option>
            </select>
          </label>
          {deadlineMode === "DATE" && (
            <label>Deadline
              <input name="deadlineAt" type="datetime-local" className="mt-1 w-full rounded-lg border p-2" />
            </label>
          )}
          {deadlineMode === "DURATION" && (
            <label>Durasi (menit)
              <input value={deadlineDuration} onChange={(event) => setDeadlineDuration(event.target.value)} type="number" min={1} max={10080} required className="mt-1 w-full rounded-lg border p-2" />
            </label>
          )}
        </div>
      </>}
      <label className="text-sm md:col-span-2">Target kelas (opsional)
        <select ref={classSelectRef} name="kelasIds" multiple value={selectedClassIds.filter((id) => availableClasses.some((kelas) => kelas.id === id))} onChange={(event) => setSelectedClassIds(Array.from(event.target.selectedOptions, (option) => option.value))} size={Math.min(Math.max(availableClasses.length, 2), 6)} className="mt-1 w-full rounded-lg border p-2">
          {availableClasses.map((kelas) => <option key={kelas.id} value={kelas.id}>{kelas.label}</option>)}
        </select>
        {teacherAssignments.length > 0 && !availableClasses.length && (
          <span className="mt-1 block text-xs text-amber-700">Pilih mata pelajaran yang ditugaskan agar kelas tersedia.</span>
        )}
      </label>
      <label className="text-sm md:col-span-2">{resource === "materi" ? "Deskripsi" : "Instruksi"}
        <textarea name="deskripsi" rows={3} maxLength={20000} className="mt-1 w-full rounded-lg border p-2" />
      </label>
      {error && <p role="alert" className="text-sm text-status-pending md:col-span-2">{error}</p>}
      {message && <p role="status" className="text-sm text-status-done md:col-span-2">{message}</p>}
      <div className="md:col-span-2">
        <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {saving ? "Menyimpan..." : "Buat"}
        </button>
      </div>
    </form>
    {resource === "asesmen" && !onCreated && (
      <section className="mb-6 space-y-4 rounded-xl border bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">Impor Ujian / Kuis</h2>
            <p className="mt-1 text-sm text-gray-500">Impor satu asesmen per file. Excel .xlsx, Word .docx, atau PDF teks (bukan scan), maksimal 4 MB.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadExcelTemplate} className="rounded-lg border px-3 py-2 text-sm">Template Excel</button>
            <button type="button" onClick={downloadWordTemplate} className="rounded-lg border px-3 py-2 text-sm">Template Word</button>
          </div>
        </div>
        <form onSubmit={importAssessment} className="flex flex-wrap items-end gap-3">
          <label className="min-w-64 flex-1 text-sm">File asesmen
            <input name="file" type="file" accept=".xlsx,.docx,.pdf" required className="mt-1 block w-full rounded-lg border p-2 text-sm" />
          </label>
          <button disabled={importing} className="rounded-lg bg-brand px-4 py-2.5 text-sm text-white disabled:opacity-50">
            {importing ? "Mengimpor..." : "Impor asesmen"}
          </button>
        </form>
        <ul className="list-inside list-disc space-y-1 text-xs text-gray-500">
          <li>Nama mapel dan judul kelas harus sudah ada di sistem; kelas dipisahkan dengan titik koma.</li>
          <li>Waktu publikasi kosong berarti asesmen langsung terbit; isi waktu ISO jika ingin dijadwalkan.</li>
          <li>Excel memakai satu baris per soal dan kolom Tipe Soal, Pertanyaan, Opsi A–J, serta Kunci Jawaban (contoh: A atau A,C).</li>
          <li>Word/PDF memakai label Judul, Tipe, Mata Pelajaran, Kelas, Durasi Menit, lalu blok [SOAL PILIHAN_GANDA], [SOAL CHECKBOX], atau [SOAL ESSAY].</li>
          <li>PDF harus punya teks yang bisa dipilih/disalin. PDF hasil ekspor Lumina bisa diimpor kembali.</li>
        </ul>
        {importError && <p role="alert" className="text-sm text-status-pending">{importError}</p>}
      </section>
    )}
    </>
  );
}
