"use client";

import { FormEvent, useState } from "react";
import { downloadCsv } from "@/components/csvDownload";

type Subject = { id: string; nama: string; assignments: number; usage: number };

async function postAction(data: Record<string, string>) {
  const response = await fetch("/api/admin/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Aksi mata pelajaran gagal.");
  return result;
}

export default function PrismaSubjectsManager({ initialSubjects }: { initialSubjects: Subject[] }) {
  const [subjects, setSubjects] = useState(initialSubjects);
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");
  const [bulkNames, setBulkNames] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editingName, setEditingName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const visibleSubjects = subjects.filter((subject) =>
    subject.nama.toLocaleLowerCase("id-ID").includes(search.trim().toLocaleLowerCase("id-ID")),
  );

  async function refreshSubjects() {
    const response = await fetch("/api/admin/structure");
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Daftar mapel gagal dimuat.");
    setSubjects(result.subjects.map((subject) => ({
      id: subject.id,
      nama: subject.nama,
      assignments: subject._count.kelasGuruMapel,
      usage: subject._count.asesmen + subject._count.tugas + subject._count.materi,
    })));
  }

  async function addSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "create-subject", nama: newName });
      await refreshSubjects();
      setNewName("");
      setMessage("Mata pelajaran berhasil disimpan.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Mapel gagal disimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function addBulkSubjects(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await postAction({ action: "bulk-subjects", names: bulkNames });
      await refreshSubjects();
      setBulkNames("");
      setMessage(`${result.created} mapel ditambahkan; ${result.existing} sudah ada.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Mapel gagal ditambahkan.");
    } finally {
      setBusy(false);
    }
  }

  async function importSubjects(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const formData = new FormData(form);
      formData.set("type", "mapel");
      const response = await fetch("/api/admin/structure/import", { method: "POST", body: formData });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Impor mapel gagal.");
      await refreshSubjects();
      form.reset();
      setMessage(`${result.created} mapel diimpor; ${result.existing} sudah ada.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impor mapel gagal.");
    } finally {
      setBusy(false);
    }
  }

  async function renameSubject(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "rename-subject", id, nama: editingName });
      await refreshSubjects();
      setEditingId("");
      setMessage("Nama mata pelajaran berhasil diperbarui.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Nama mapel gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteSubject(subject: Subject) {
    if (!window.confirm(`Hapus mata pelajaran "${subject.nama}"?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "delete-subject", id: subject.id });
      await refreshSubjects();
      setMessage("Mata pelajaran berhasil dihapus.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Mapel gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  function exportSubjects() {
    downloadCsv("daftar-mapel.csv", ["ID Mapel", "Nama Mapel"], subjects.map(({ id, nama }) => [id, nama]));
  }

  return (
    <main className="space-y-6 p-4 sm:p-6 md:p-8 dark:text-gray-100">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:via-gray-800 dark:to-gray-900/70">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Data Akademik</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Mata Pelajaran</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Buat, ubah, impor, ekspor, dan kelola mata pelajaran sekolah.</p>
      </header>

      <section className="grid gap-4 lg:grid-cols-3">
        <form onSubmit={addSubject} className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div>
            <h2 className="font-semibold">Tambah satu mapel</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Masukkan satu nama mata pelajaran.</p>
          </div>
          <label className="block text-sm">
            Nama mapel
            <input value={newName} onChange={(event) => setNewName(event.target.value)} required maxLength={150} className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2.5 dark:border-gray-600 dark:bg-gray-900" />
          </label>
          <button disabled={busy} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Simpan Mapel</button>
        </form>

        <form onSubmit={addBulkSubjects} className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div>
            <h2 className="font-semibold">Tambah sederet</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Satu nama mapel per baris, maksimal 1000.</p>
          </div>
          <label className="block text-sm">
            Daftar nama
            <textarea value={bulkNames} onChange={(event) => setBulkNames(event.target.value)} rows={4} required maxLength={160000} placeholder={"Matematika\nBahasa Indonesia\nPemrograman Web"} className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2.5 dark:border-gray-600 dark:bg-gray-900" />
          </label>
          <button disabled={busy} className="rounded-lg border border-gray-300 px-4 py-2 text-sm disabled:opacity-50 dark:border-gray-600">Tambah Sederet</button>
        </form>

        <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <div>
            <h2 className="font-semibold">Impor / Ekspor</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Excel .xlsx atau CSV UTF-8, maksimal 5 MB.</p>
          </div>
          <form onSubmit={importSubjects} className="space-y-3">
            <label className="block text-sm">
              File mapel
              <input name="file" type="file" accept=".xlsx,.csv" required className="mt-1 block w-full rounded-lg border border-gray-300 bg-white p-2 text-sm dark:border-gray-600 dark:bg-gray-900" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Impor File</button>
              <button type="button" onClick={exportSubjects} className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-600">Ekspor CSV</button>
            </div>
          </form>
        </section>
      </section>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-gray-700">
          <div>
            <h2 className="font-semibold">Daftar Mata Pelajaran</h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{visibleSubjects.length} dari {subjects.length} mapel</p>
          </div>
          <label className="block w-full sm:max-w-xs">
            <span className="sr-only">Cari mata pelajaran</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Cari mapel..." className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm dark:border-gray-600 dark:bg-gray-900" />
          </label>
        </div>
        {visibleSubjects.length === 0 ? (
          <p className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">{subjects.length ? "Mapel tidak ditemukan." : "Belum ada mata pelajaran. Tambahkan melalui formulir di atas."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-700 dark:text-gray-300">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">ID Mapel</th>
                  <th className="px-4 py-3">Nama</th>
                  <th className="whitespace-nowrap px-4 py-3">Penugasan kelas/guru</th>
                  <th className="whitespace-nowrap px-4 py-3">Konten terkait</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visibleSubjects.map((subject) => (
                  <tr key={subject.id} className="border-t border-gray-100 dark:border-gray-700">
                    <td className="max-w-48 break-all px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400">{subject.id}</td>
                    <td className="px-4 py-3 font-medium">
                      {editingId === subject.id ? (
                        <form onSubmit={(event) => renameSubject(event, subject.id)} className="flex min-w-56 gap-2">
                          <input value={editingName} onChange={(event) => setEditingName(event.target.value)} required maxLength={150} aria-label="Nama mapel baru" className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 dark:border-gray-600 dark:bg-gray-900" />
                          <button disabled={busy} className="text-brand hover:underline">Simpan</button>
                          <button type="button" onClick={() => setEditingId("")} className="text-gray-500 hover:underline dark:text-gray-400">Batal</button>
                        </form>
                      ) : subject.nama}
                    </td>
                    <td className="px-4 py-3">{subject.assignments}</td>
                    <td className="px-4 py-3">{subject.usage}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {editingId !== subject.id && (
                        <div className="flex gap-3">
                          <button type="button" onClick={() => { setEditingId(subject.id); setEditingName(subject.nama); }} className="font-medium text-brand hover:underline">Ubah</button>
                          <button type="button" disabled={busy} onClick={() => deleteSubject(subject)} className="font-medium text-red-600 hover:underline disabled:opacity-50">Hapus</button>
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
    </main>
  );
}
