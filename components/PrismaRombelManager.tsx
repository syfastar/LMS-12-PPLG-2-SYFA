"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { downloadCsv } from "@/components/csvDownload";
import { buildClassReferenceLabel, SCHOOL_LEVELS } from "@/lib/schoolStructureShared";

type Major = { id: string; nama: string };
type Rombel = {
  id: string;
  label: string;
  jenjang: string;
  tingkat: number | null;
  rombel: string | null;
  jurusanId: string | null;
  jurusan: string | null;
  kelas: { id: string; judul: string } | null;
  students: number;
};

const emptyForm = { jenjang: "", tingkat: "", jurusanId: "", rombel: "" };

function displayLabel(item: Rombel) {
  return item.tingkat !== null && item.rombel
    ? buildClassReferenceLabel({
        jenjang: item.jenjang,
        jurusanId: item.jurusanId,
        tingkat: item.tingkat,
        rombel: item.rombel,
      }, item.jurusan)
    : item.label;
}

async function postAction(data: Record<string, unknown>) {
  const response = await fetch("/api/admin/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Aksi rombel gagal.");
  return result;
}

export default function PrismaRombelManager({
  initialReferences,
  majors,
  basePath,
}: {
  initialReferences: Rombel[];
  majors: Major[];
  basePath: string;
}) {
  const [references, setReferences] = useState(initialReferences);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [editingForm, setEditingForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const visibleReferences = references.filter((item) =>
    [displayLabel(item), item.jenjang, item.jurusan, item.rombel]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("id-ID")
      .includes(search.trim().toLocaleLowerCase("id-ID")),
  );

  async function refreshReferences() {
    const response = await fetch("/api/admin/structure");
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Daftar rombel gagal dimuat.");
    setReferences(result.references.map((item: {
      id: string;
      label: string;
      jenjang: string;
      tingkat: number | null;
      rombel: string | null;
      jurusanId: string | null;
      jurusan: { id: string; nama: string } | null;
      kelas: { id: string; judul: string } | null;
      _count: { siswa: number };
    }) => ({
      id: item.id,
      label: item.label,
      jenjang: item.jenjang,
      tingkat: item.tingkat,
      rombel: item.rombel,
      jurusanId: item.jurusanId,
      jurusan: item.jurusan?.nama || null,
      kelas: item.kelas,
      students: item._count.siswa,
    })));
  }

  async function saveReference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({
        action: "create-reference",
        jenjang: form.jenjang,
        tingkat: form.tingkat,
        jurusanId: form.jurusanId,
        rombel: form.rombel,
      });
      await refreshReferences();
      setForm(emptyForm);
      setMessage("Rombel berhasil dibuat. Buat kelas pembelajarannya dari menu Buat Kelas.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Rombel gagal dibuat.");
    } finally {
      setBusy(false);
    }
  }

  async function updateReference(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "update-reference", id, ...editingForm });
      await refreshReferences();
      setEditingId("");
      setMessage("Data rombel berhasil diperbarui.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Rombel gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteReference(item: Rombel) {
    if (!window.confirm(`Hapus rombel "${displayLabel(item)}"?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "delete-reference", id: item.id });
      await refreshReferences();
      setMessage("Rombel berhasil dihapus.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Rombel gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  async function importRombels(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setImporting(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData(formElement);
      formData.set("type", "rombel");
      const response = await fetch("/api/admin/structure/import", { method: "POST", body: formData });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Impor rombel gagal.");
      await refreshReferences();
      formElement.reset();
      setMessage(`${result.created} rombel ditambahkan; ${result.existing} sudah ada; ${result.skipped} baris dilewati.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impor rombel gagal.");
    } finally {
      setImporting(false);
    }
  }

  function exportRombels() {
    downloadCsv(
      "daftar-rombel.csv",
      ["Label", "Jenjang", "Jurusan", "Tingkat", "Rombel", "Kelas Pembelajaran", "Jumlah Siswa"],
      references.map((item) => [
        displayLabel(item),
        item.jenjang,
        item.jurusan,
        item.tingkat,
        item.rombel,
        item.kelas?.judul || "",
        item.students,
      ]),
    );
  }

  function startEditing(item: Rombel) {
    setEditingId(item.id);
    setEditingForm({
      jenjang: item.jenjang,
      tingkat: String(item.tingkat || ""),
      jurusanId: item.jurusanId || "",
      rombel: item.rombel || "",
    });
  }

  return (
    <section id="rombel" className="space-y-6 p-4 sm:p-6 md:p-8 dark:text-gray-100">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:to-gray-900">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Manajemen Sekolah</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Rombongan Belajar</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Kelola rombel secara terpisah. Rombel belum otomatis menjadi kelas pembelajaran.</p>
        <Link href="#buat-kelas" className="mt-4 inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
          Buat Kelas dari Rombel
        </Link>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}

      <section className="grid gap-5 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.5fr)]">
        <form onSubmit={saveReference} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div>
            <h2 className="text-lg font-semibold">Tambah Rombel</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Buat struktur kelas siswa terlebih dahulu.</p>
          </div>
          <label className="block text-sm">Jenjang
            <select value={form.jenjang} onChange={(event) => setForm((current) => ({ ...current, jenjang: event.target.value }))} required className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900">
              <option value="">Pilih jenjang</option>
              {SCHOOL_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
          </label>
          <label className="block text-sm">Jurusan
            <select value={form.jurusanId} onChange={(event) => setForm((current) => ({ ...current, jurusanId: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900">
              <option value="">Tanpa jurusan</option>
              {majors.map((major) => <option key={major.id} value={major.id}>{major.nama}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">Tingkat
              <input value={form.tingkat} onChange={(event) => setForm((current) => ({ ...current, tingkat: event.target.value }))} type="number" min={form.jenjang === "SMP" ? 7 : 10} max={form.jenjang === "SMP" ? 9 : 12} required className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
            </label>
            <label className="text-sm">Nama Rombel
              <input value={form.rombel} onChange={(event) => setForm((current) => ({ ...current, rombel: event.target.value }))} required maxLength={50} placeholder="1" className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
            </label>
          </div>
          <button disabled={busy} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
            {busy ? "Menyimpan..." : "Simpan Rombel"}
          </button>
        </form>

        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
            <div>
              <h2 className="font-semibold">Daftar Rombel</h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{visibleReferences.length} dari {references.length} rombel</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" aria-label="Cari rombel" placeholder="Cari rombel..." className="min-w-40 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900" />
              <button type="button" onClick={exportRombels} className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600">Ekspor CSV</button>
            </div>
          </div>

          <div className="border-b border-gray-100 p-4 dark:border-gray-700">
            <form onSubmit={importRombels} className="flex flex-wrap items-end gap-3">
              <label className="min-w-48 flex-1 text-sm">Impor rombel dari Excel/CSV
                <input name="file" type="file" accept=".xlsx,.csv" required className="mt-1 block w-full rounded-lg border border-gray-300 bg-white p-2 text-sm dark:border-gray-600 dark:bg-gray-900" />
              </label>
              <button disabled={importing} className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-gray-600">{importing ? "Mengimpor..." : "Impor"}</button>
            </form>
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Kolom yang dikenali: Jenjang, Jurusan, Tingkat, Rombel. Impor hanya membuat rombel, bukan kelas pembelajaran.</p>
          </div>

          {!visibleReferences.length ? (
            <p className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">{references.length ? "Rombel tidak ditemukan." : "Belum ada rombel. Tambahkan melalui formulir di sebelah kiri."}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-700 dark:text-gray-300">
                  <tr><th className="px-3 py-3">Rombel</th><th className="px-3 py-3">Jenjang / Jurusan</th><th className="px-3 py-3">Tingkat</th><th className="px-3 py-3">Kelas</th><th className="px-3 py-3">Siswa</th><th className="px-3 py-3">Aksi</th></tr>
                </thead>
                <tbody>
                  {visibleReferences.map((item) => (
                    <tr key={item.id} className="border-t border-gray-100 align-top dark:border-gray-700">
                      <td className="px-3 py-3 font-medium">
                        {editingId === item.id ? (
                          <form onSubmit={(event) => updateReference(event, item.id)} className="min-w-56 space-y-2">
                            <select value={editingForm.jenjang} onChange={(event) => setEditingForm((current) => ({ ...current, jenjang: event.target.value }))} required aria-label="Jenjang" className="w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-900">
                              <option value="">Pilih jenjang</option>
                              {SCHOOL_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
                            </select>
                            <select value={editingForm.jurusanId} onChange={(event) => setEditingForm((current) => ({ ...current, jurusanId: event.target.value }))} aria-label="Jurusan" className="w-full rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-900">
                              <option value="">Tanpa jurusan</option>
                              {majors.map((major) => <option key={major.id} value={major.id}>{major.nama}</option>)}
                            </select>
                            <div className="flex gap-2">
                              <input value={editingForm.tingkat} onChange={(event) => setEditingForm((current) => ({ ...current, tingkat: event.target.value }))} type="number" min={editingForm.jenjang === "SMP" ? 7 : 10} max={editingForm.jenjang === "SMP" ? 9 : 12} required aria-label="Tingkat" className="w-20 rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-900" />
                              <input value={editingForm.rombel} onChange={(event) => setEditingForm((current) => ({ ...current, rombel: event.target.value }))} required maxLength={50} aria-label="Nama rombel" className="min-w-0 flex-1 rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-900" />
                            </div>
                            <div className="flex gap-3">
                              <button disabled={busy} className="text-brand hover:underline disabled:opacity-50">Simpan</button>
                              <button type="button" onClick={() => setEditingId("")} className="text-gray-500 hover:underline dark:text-gray-400">Batal</button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <span className="block">{displayLabel(item)}</span>
                            <span className="text-xs font-normal text-gray-500 dark:text-gray-400">{item.rombel ? `Rombel ${item.rombel}` : "Nama rombel belum ditentukan"}</span>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-3">{item.jenjang}<span className="block text-xs text-gray-500 dark:text-gray-400">{item.jurusan || "Tanpa jurusan"}</span></td>
                      <td className="px-3 py-3">{item.tingkat ?? "—"}</td>
                      <td className="px-3 py-3">
                        {item.kelas ? (
                          <Link href={`${basePath}/kelas/${item.kelas.id}`} className="text-brand hover:underline">{item.kelas.judul}</Link>
                        ) : (
                          <Link href={`${basePath}/buat-kelas`} className="text-amber-700 hover:underline dark:text-amber-300">Belum dibuat</Link>
                        )}
                      </td>
                      <td className="px-3 py-3">{item.students}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {editingId !== item.id && (
                          <div className="flex gap-3">
                            <button type="button" onClick={() => startEditing(item)} className="font-medium text-brand hover:underline">Ubah</button>
                            <button type="button" disabled={busy || !!item.kelas || item.students > 0} title={item.kelas || item.students ? "Rombel masih digunakan" : undefined} onClick={() => deleteReference(item)} className="font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-40">Hapus</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
    </section>
  );
}
