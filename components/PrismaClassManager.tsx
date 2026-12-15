"use client";

import { FormEvent, useState } from "react";
import { downloadCsv } from "@/components/csvDownload";

type InitialData = {
  classes: Array<{ id: string; judul: string; label: string; siswa: number; assignments: number }>;
  references: Array<{ id: string; label: string; jenjang: string; tingkat: number | null; rombel: string | null; jurusan: string; kelasId: string | null; kelas: string }>;
  subjects: Array<{ id: string; nama: string }>;
  teachers: Array<{ id: string; nama: string }>;
  majors: Array<{ id: string; nama: string }>;
};

type ImportIssue = { row: number; reason: string };

async function postAction(data: Record<string, string>) {
  const response = await fetch("/api/admin/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Aksi gagal.");
  return result;
}

export default function PrismaClassManager({ initialData }: { initialData: InitialData }) {
  const [data, setData] = useState(initialData);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [importType, setImportType] = useState<"kelas" | "jurusan" | "mapel">("kelas");
  const [importing, setImporting] = useState(false);
  const [issues, setIssues] = useState<ImportIssue[]>([]);

  async function refreshData() {
    const response = await fetch("/api/admin/structure");
    const refreshed = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(refreshed.error || "Data gagal dimuat ulang.");
    setData({
      classes: refreshed.classes.map((item) => ({
        id: item.id,
        judul: item.judul,
        label: item.kelasReferensi?.label || "Belum dipetakan",
        siswa: item._count.siswa,
        assignments: item._count.guruMapel,
      })),
      references: refreshed.references.map((item) => ({
        id: item.id,
        label: item.label,
        jenjang: item.jenjang,
        tingkat: item.tingkat,
        rombel: item.rombel,
        jurusan: item.jurusan?.nama || "—",
        kelasId: item.kelas?.id || null,
        kelas: item.kelas?.judul || "—",
      })),
      subjects: refreshed.subjects,
      teachers: refreshed.teachers,
      majors: refreshed.majors,
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setMessage("");
    setIssues([]);
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      await postAction({
        action,
        ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value)])),
      });
      if (action === "create-class" || action === "create-subject") await refreshData();
      form.reset();
      setMessage(
        action === "create-class"
          ? "Rombel dan ruang kelas berhasil dibuat."
          : action === "create-subject"
            ? "Mata pelajaran tersimpan."
            : "Penugasan berhasil disimpan.",
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Aksi gagal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleBulkNames(event: FormEvent<HTMLFormElement>, type: "mapel" | "jurusan") {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setMessage("");
    setIssues([]);
    try {
      const formData = new FormData(form);
      const result = await postAction({
        action: type === "mapel" ? "bulk-subjects" : "bulk-majors",
        names: String(formData.get("names") || ""),
      });
      await refreshData();
      form.reset();
      setMessage(`${result.created} ${type} ditambahkan; ${result.existing} sudah ada.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Simpan data massal gagal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSpreadsheetImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setImporting(true);
    setError("");
    setMessage("");
    setIssues([]);
    try {
      const formData = new FormData(form);
      formData.set("type", importType);
      const response = await fetch("/api/admin/structure/import", { method: "POST", body: formData });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Impor data gagal.");
      await refreshData();
      form.reset();
      setIssues(result.issues || []);
      setMessage(`${result.created} data ditambahkan; ${result.existing} sudah ada; ${result.skipped} baris dilewati.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impor data gagal.");
    } finally {
      setImporting(false);
    }
  }

  function exportSubjects() {
    downloadCsv("daftar-mapel.csv", ["Nama Mapel"], data.subjects.map(({ nama }) => [nama]));
  }

  function exportMajors() {
    downloadCsv("daftar-jurusan.csv", ["Nama Jurusan"], data.majors.map(({ nama }) => [nama]));
  }

  function exportClasses() {
    downloadCsv(
      "daftar-kelas-rombel.csv",
      ["ID Rombel", "ID Kelas", "Jenjang", "Jurusan", "Tingkat", "Rombel", "Label", "Kelas"],
      data.references.map((item) => [
        item.id,
        item.kelasId || "",
        item.jenjang,
        item.jurusan,
        item.tingkat,
        item.rombel,
        item.label,
        item.kelas,
      ]),
    );
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={(event) => handleSubmit(event, "create-class")} className="space-y-3 rounded-xl border bg-white p-5">
          <h2 className="font-semibold">Buat Rombel & Kelas</h2>
          <label className="block text-sm">Jenjang<input name="jenjang" required maxLength={50} placeholder="SMK" className="mt-1 w-full rounded-lg border p-2" /></label>
          <label className="block text-sm">Jurusan<input name="jurusan" required maxLength={150} className="mt-1 w-full rounded-lg border p-2" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">Tingkat<input name="tingkat" type="number" min={1} required className="mt-1 w-full rounded-lg border p-2" /></label>
            <label className="text-sm">Rombel<input name="rombel" required maxLength={50} placeholder="2" className="mt-1 w-full rounded-lg border p-2" /></label>
          </div>
          <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">Buat Kelas</button>
        </form>

        <section className="space-y-4 rounded-xl border bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Mata Pelajaran</h2>
            <button type="button" onClick={exportSubjects} className="rounded-lg border px-3 py-2 text-sm">Ekspor CSV</button>
          </div>
          <form onSubmit={(event) => handleSubmit(event, "create-subject")} className="flex flex-wrap items-end gap-3">
            <label className="min-w-48 flex-1 text-sm">Tambah satu mapel<input name="nama" required maxLength={150} className="mt-1 w-full rounded-lg border p-2" /></label>
            <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">Simpan Mapel</button>
          </form>
          <form onSubmit={(event) => handleBulkNames(event, "mapel")} className="space-y-2 border-t pt-4">
            <label className="block text-sm">Tambah banyak sekaligus <span className="text-gray-500">(satu mapel per baris)</span>
              <textarea name="names" rows={4} required maxLength={160000} placeholder={"Matematika\nBahasa Indonesia\nPemrograman Web"} className="mt-1 w-full rounded-lg border p-2" />
            </label>
            <button disabled={saving} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Tambah sederet</button>
          </form>
        </section>

        <section className="space-y-4 rounded-xl border bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Jurusan</h2>
            <button type="button" onClick={exportMajors} className="rounded-lg border px-3 py-2 text-sm">Ekspor CSV</button>
          </div>
          <form onSubmit={(event) => handleBulkNames(event, "jurusan")} className="space-y-2">
            <label className="block text-sm">Tambah banyak jurusan <span className="text-gray-500">(satu jurusan per baris)</span>
              <textarea name="names" rows={4} required maxLength={160000} placeholder={"Pengembangan Perangkat Lunak dan Gim\nTeknik Jaringan Komputer"} className="mt-1 w-full rounded-lg border p-2" />
            </label>
            <button disabled={saving} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Tambah jurusan</button>
          </form>
        </section>

        <form onSubmit={(event) => handleSubmit(event, "assign-teacher")} className="space-y-3 rounded-xl border bg-white p-5 lg:col-span-2">
          <h2 className="font-semibold">Tugaskan Guru ke Kelas & Mapel</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-sm">Kelas<select name="kelasId" required className="mt-1 w-full rounded-lg border p-2">
              <option value="">Pilih kelas</option>
              {data.classes.map((item) => <option key={item.id} value={item.id}>{item.judul}</option>)}
            </select></label>
            <label className="text-sm">Guru<select name="guruId" required className="mt-1 w-full rounded-lg border p-2">
              <option value="">Pilih Guru</option>
              {data.teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.nama}</option>)}
            </select></label>
            <label className="text-sm">Mapel<select name="mapelId" required className="mt-1 w-full rounded-lg border p-2">
              <option value="">Pilih mapel</option>
              {data.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.nama}</option>)}
            </select></label>
          </div>
          <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">Simpan Penugasan</button>
        </form>
      </section>

      {error && <p role="alert" className="text-sm text-status-pending">{error}</p>}
      {message && <p role="status" className="text-sm text-status-done">{message}</p>}
      {issues.length > 0 && (
        <ul className="max-h-48 list-inside list-disc overflow-auto rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          {issues.map((item) => <li key={`${item.row}-${item.reason}`}>Baris {item.row}: {item.reason}</li>)}
        </ul>
      )}

      <section className="space-y-4 rounded-xl border bg-white p-5">
        <div>
          <h2 className="font-semibold">Impor dari Excel / CSV</h2>
          <p className="mt-1 text-sm text-gray-500">Maksimal 5 MB. File .xlsx atau CSV UTF-8. Header kolom dikenali otomatis.</p>
        </div>
        <form onSubmit={handleSpreadsheetImport} className="grid gap-3 md:grid-cols-[200px_1fr_auto] md:items-end">
          <label className="text-sm">Jenis data
            <select value={importType} onChange={(event) => setImportType(event.target.value as "kelas" | "jurusan" | "mapel")} className="mt-1 w-full rounded-lg border p-2">
              <option value="kelas">Kelas & rombel</option>
              <option value="jurusan">Jurusan</option>
              <option value="mapel">Mata pelajaran</option>
            </select>
          </label>
          <label className="text-sm">Pilih file
            <input name="file" type="file" accept=".xlsx,.csv" required className="mt-1 block w-full rounded-lg border p-2 text-sm" />
          </label>
          <button disabled={importing} className="rounded-lg bg-brand px-4 py-2.5 text-sm text-white disabled:opacity-50">{importing ? "Mengimpor..." : "Impor file"}</button>
        </form>
        <p className="text-xs text-gray-500">
          {importType === "kelas"
            ? "Kolom: Jenjang, Jurusan, Tingkat, Rombel (maks. 500 baris)."
            : importType === "jurusan"
              ? "Kolom: Nama Jurusan (maks. 1000 baris)."
              : "Kolom: Nama Mapel (maks. 1000 baris)."}
        </p>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="overflow-x-auto rounded-xl border bg-white">
          <div className="flex items-center justify-between gap-3 p-4">
            <h2 className="font-semibold">Daftar Kelas</h2>
            <button type="button" onClick={exportClasses} className="rounded-lg border px-3 py-2 text-sm">Ekspor CSV</button>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500"><tr><th className="p-3">Kelas</th><th className="p-3">ID Kelas</th><th className="p-3">Rombel</th><th className="p-3">Siswa</th><th className="p-3">Guru/Mapel</th></tr></thead>
            <tbody>{data.classes.map((item) => <tr key={item.id} className="border-t"><td className="p-3">{item.judul}</td><td className="max-w-48 break-all p-3 font-mono text-xs text-gray-500">{item.id}</td><td className="p-3">{item.label}</td><td className="p-3">{item.siswa}</td><td className="p-3">{item.assignments}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="overflow-x-auto rounded-xl border bg-white">
          <div className="flex items-center justify-between gap-3 p-4">
            <h2 className="font-semibold">Struktur Jurusan & Rombel</h2>
            <button type="button" onClick={exportClasses} className="rounded-lg border px-3 py-2 text-sm">Ekspor CSV</button>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500"><tr><th className="p-3">Rombel</th><th className="p-3">ID Rombel</th><th className="p-3">Jenjang</th><th className="p-3">Jurusan</th><th className="p-3">Kelas</th><th className="p-3">ID Kelas</th></tr></thead>
            <tbody>{data.references.map((item) => <tr key={item.id} className="border-t"><td className="p-3">{item.label}</td><td className="max-w-48 break-all p-3 font-mono text-xs text-gray-500">{item.id}</td><td className="p-3">{item.jenjang}</td><td className="p-3">{item.jurusan}</td><td className="p-3">{item.kelas}</td><td className="max-w-48 break-all p-3 font-mono text-xs text-gray-500">{item.kelasId || "—"}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
