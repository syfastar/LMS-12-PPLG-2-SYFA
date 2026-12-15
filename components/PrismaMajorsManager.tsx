"use client";

import { FormEvent, useState } from "react";
import { downloadCsv } from "@/components/csvDownload";

type Major = { id: string; nama: string; rombelCount: number };

async function postAction(data: Record<string, unknown>) {
  const response = await fetch("/api/admin/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Aksi jurusan gagal.");
  return result;
}

export default function PrismaMajorsManager({ initialMajors }: { initialMajors: Major[] }) {
  const [majors, setMajors] = useState(initialMajors);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editingName, setEditingName] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const visibleMajors = majors.filter((item) =>
    item.nama.toLocaleLowerCase("id-ID").includes(search.trim().toLocaleLowerCase("id-ID")),
  );

  async function refreshMajors() {
    const response = await fetch("/api/admin/structure");
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Daftar jurusan gagal dimuat.");
    setMajors(result.majors.map((item: {
      id: string;
      nama: string;
      _count: { kelasReferensi: number };
    }) => ({ id: item.id, nama: item.nama, rombelCount: item._count.kelasReferensi })));
  }

  async function createMajor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "create-major", nama: newName });
      await refreshMajors();
      setNewName("");
      setMessage("Jurusan berhasil ditambahkan.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Jurusan gagal ditambahkan.");
    } finally {
      setBusy(false);
    }
  }

  async function updateMajor(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "update-major", id, nama: editingName });
      await refreshMajors();
      setEditingId("");
      setMessage("Jurusan berhasil diperbarui; label rombel terkait ikut diperbarui.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Jurusan gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteMajor(item: Major) {
    if (!window.confirm(`Hapus jurusan "${item.nama}"?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "delete-major", id: item.id });
      await refreshMajors();
      setMessage("Jurusan berhasil dihapus.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Jurusan gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  async function importMajors(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setImporting(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData(form);
      formData.set("type", "jurusan");
      const response = await fetch("/api/admin/structure/import", { method: "POST", body: formData });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Impor jurusan gagal.");
      await refreshMajors();
      form.reset();
      setMessage(`${result.created} jurusan ditambahkan; ${result.existing} sudah ada; ${result.skipped} baris dilewati.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impor jurusan gagal.");
    } finally {
      setImporting(false);
    }
  }

  function exportMajors() {
    downloadCsv("daftar-jurusan.csv", ["ID Jurusan", "Nama Jurusan", "Jumlah Rombel"], majors.map((item) => [item.id, item.nama, item.rombelCount]));
  }

  return (
    <main className="space-y-6 p-4 sm:p-6 md:p-8 dark:text-gray-100">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:to-gray-900">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Manajemen Sekolah</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Jurusan</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Kelola program keahlian. Perubahan nama jurusan akan memperbarui label rombel yang terkait.</p>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}

      <section className="grid gap-5 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.5fr)]">
        <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div>
            <h2 className="text-lg font-semibold">Tambah Jurusan</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Contoh: PPLG, DKV, atau Perhotelan.</p>
          </div>
          <form onSubmit={createMajor} className="space-y-3">
            <label className="block text-sm">Nama jurusan
              <input value={newName} onChange={(event) => setNewName(event.target.value)} required maxLength={150} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
            </label>
            <button disabled={busy} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">Simpan Jurusan</button>
          </form>
          <form onSubmit={importMajors} className="space-y-3 border-t border-gray-200 pt-4 dark:border-gray-700">
            <label className="block text-sm">Impor jurusan dari Excel/CSV
              <input name="file" type="file" accept=".xlsx,.csv" required className="mt-1 block w-full rounded-lg border border-gray-300 bg-white p-2 text-sm dark:border-gray-600 dark:bg-gray-900" />
            </label>
            <button disabled={importing} className="rounded-lg border border-gray-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-gray-600">{importing ? "Mengimpor..." : "Impor File"}</button>
          </form>
        </section>

        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-700">
            <div>
              <h2 className="font-semibold">Daftar Jurusan</h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{visibleMajors.length} dari {majors.length} jurusan</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" aria-label="Cari jurusan" placeholder="Cari jurusan..." className="min-w-40 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900" />
              <button type="button" onClick={exportMajors} className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600">Ekspor CSV</button>
            </div>
          </div>
          {!visibleMajors.length ? (
            <p className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">{majors.length ? "Jurusan tidak ditemukan." : "Belum ada jurusan."}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-700 dark:text-gray-300">
                  <tr><th className="px-4 py-3">Nama Jurusan</th><th className="px-4 py-3">ID Jurusan</th><th className="px-4 py-3">Rombel</th><th className="px-4 py-3">Aksi</th></tr>
                </thead>
                <tbody>
                  {visibleMajors.map((item) => (
                    <tr key={item.id} className="border-t border-gray-100 dark:border-gray-700">
                      <td className="px-4 py-3 font-medium">
                        {editingId === item.id ? (
                          <form onSubmit={(event) => updateMajor(event, item.id)} className="flex min-w-56 gap-2">
                            <input value={editingName} onChange={(event) => setEditingName(event.target.value)} required maxLength={150} aria-label="Nama jurusan baru" className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 dark:border-gray-600 dark:bg-gray-900" />
                            <button disabled={busy} className="text-brand hover:underline disabled:opacity-50">Simpan</button>
                            <button type="button" onClick={() => setEditingId("")} className="text-gray-500 hover:underline dark:text-gray-400">Batal</button>
                          </form>
                        ) : item.nama}
                      </td>
                      <td className="max-w-40 break-all px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400">{item.id}</td>
                      <td className="px-4 py-3">{item.rombelCount}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {editingId !== item.id && (
                          <div className="flex gap-3">
                            <button type="button" onClick={() => { setEditingId(item.id); setEditingName(item.nama); }} className="font-medium text-brand hover:underline">Ubah</button>
                            <button type="button" disabled={busy || item.rombelCount > 0} title={item.rombelCount > 0 ? "Jurusan masih digunakan rombel" : undefined} onClick={() => deleteMajor(item)} className="font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-40">Hapus</button>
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
    </main>
  );
}
