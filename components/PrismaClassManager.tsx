"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { downloadCsv } from "@/components/csvDownload";

type SchoolClass = {
  id: string;
  judul: string;
  jenjang: string | null;
  jurusan: string | null;
  rombel: string | null;
  tingkat: number | null;
  referenceLabel: string | null;
  students: number;
  assignments: number;
  usageCount: number;
};

async function postAction(data: Record<string, unknown>) {
  const response = await fetch("/api/admin/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Aksi kelas gagal.");
  return result;
}

export default function PrismaClassManager({
  initialClasses,
  basePath,
}: {
  initialClasses: SchoolClass[];
  basePath: string;
}) {
  const [classes, setClasses] = useState(initialClasses);
  const [search, setSearch] = useState("");
  const [jenjangFilter, setJenjangFilter] = useState("");
  const [jurusanFilter, setJurusanFilter] = useState("");
  const [tingkatFilter, setTingkatFilter] = useState("");
  const [rombelFilter, setRombelFilter] = useState("");
  const [editingId, setEditingId] = useState("");
  const [editingTitle, setEditingTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const visibleClasses = classes.filter((item) =>
    [item.judul, item.referenceLabel, item.jenjang, item.jurusan, item.rombel]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("id-ID")
      .includes(search.trim().toLocaleLowerCase("id-ID")),
  ).filter((item) =>
    (!jenjangFilter || item.jenjang === jenjangFilter) &&
    (!jurusanFilter || item.jurusan === jurusanFilter) &&
    (!tingkatFilter || String(item.tingkat ?? "") === tingkatFilter) &&
    (!rombelFilter || item.rombel === rombelFilter),
  );
  const filterOptions = {
    jenjang: [...new Set(classes.map((item) => item.jenjang).filter((value): value is string => !!value))].sort(),
    jurusan: [...new Set(classes.map((item) => item.jurusan).filter((value): value is string => !!value))].sort(),
    tingkat: [...new Set(classes.map((item) => item.tingkat).filter((value): value is number => value !== null))].sort((a, b) => a - b),
    rombel: [...new Set(classes.map((item) => item.rombel).filter((value): value is string => !!value))].sort(),
  };

  async function refreshClasses() {
    const response = await fetch("/api/admin/structure");
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Daftar kelas gagal dimuat.");
    setClasses(result.classes.map((item: {
      id: string;
      judul: string;
      kelasReferensi: {
        label: string;
        jenjang: string;
        tingkat: number | null;
        rombel: string | null;
        jurusan: { nama: string } | null;
      } | null;
      _count: {
        siswa: number;
        guruMapel: number;
        pengumuman: number;
        asesmenKelas: number;
        materiKelas: number;
        tugasKelas: number;
      };
    }) => ({
      id: item.id,
      judul: item.judul,
      jenjang: item.kelasReferensi?.jenjang || null,
      jurusan: item.kelasReferensi?.jurusan?.nama || null,
      rombel: item.kelasReferensi?.rombel || null,
      tingkat: item.kelasReferensi?.tingkat || null,
      referenceLabel: item.kelasReferensi?.label || null,
      students: item._count.siswa,
      assignments: item._count.guruMapel,
      usageCount: Object.values(item._count).reduce((total, count) => total + count, 0),
    })));
  }

  async function renameClass(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "update-class", id, judul: editingTitle });
      await refreshClasses();
      setEditingId("");
      setMessage("Nama kelas berhasil diperbarui.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Nama kelas gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteClass(item: SchoolClass) {
    if (!window.confirm(`Hapus kelas "${item.judul}"? Rombelnya tetap tersimpan dan bisa dipakai kembali.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "delete-class", id: item.id });
      await refreshClasses();
      setMessage("Kelas berhasil dihapus.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kelas gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  function exportClasses() {
    downloadCsv(
      "daftar-kelas.csv",
      ["Nama Kelas", "Jenjang", "Jurusan", "Tingkat", "Rombel", "Siswa", "Penugasan Guru"],
      classes.map((item) => [
        item.judul,
        item.jenjang,
        item.jurusan,
        item.tingkat,
        item.rombel,
        item.students,
        item.assignments,
      ]),
    );
  }

  return (
    <main className="space-y-6 p-4 sm:p-6 md:p-8 dark:text-gray-100">
      <header className="flex flex-col gap-4 rounded-2xl border border-brand/10 bg-gradient-to-br from-white to-brand-light/50 p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between sm:p-7 dark:from-gray-800 dark:to-gray-900">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Manajemen Sekolah</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Kelas Pembelajaran</h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Lihat dan kelola kelas yang benar-benar digunakan siswa dan guru.</p>
        </div>
        <Link href={`${basePath}/buat-kelas`} className="w-fit rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-dark">
          Buat Kelas dari Rombel
        </Link>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Total kelas", value: classes.length },
          { label: "Siswa terdaftar", value: classes.reduce((total, item) => total + item.students, 0) },
          { label: "Kelas tanpa rombel", value: classes.filter((item) => !item.referenceLabel).length },
        ].map((item) => (
          <article key={item.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <p className="text-sm text-gray-500 dark:text-gray-400">{item.label}</p>
            <p className="mt-1 text-2xl font-semibold">{item.value}</p>
          </article>
        ))}
      </section>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-gray-700">
          <div>
            <h2 className="font-semibold">Daftar Kelas</h2>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{visibleClasses.length} dari {classes.length} kelas</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama, jurusan, atau rombel..."
              aria-label="Cari kelas"
              className="min-w-56 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900"
            />
            <select value={jenjangFilter} onChange={(event) => setJenjangFilter(event.target.value)} aria-label="Filter jenjang" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900">
              <option value="">Semua jenjang</option>
              {filterOptions.jenjang.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={jurusanFilter} onChange={(event) => setJurusanFilter(event.target.value)} aria-label="Filter jurusan" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900">
              <option value="">Semua jurusan</option>
              {filterOptions.jurusan.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={tingkatFilter} onChange={(event) => setTingkatFilter(event.target.value)} aria-label="Filter tingkat" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900">
              <option value="">Semua tingkat</option>
              {filterOptions.tingkat.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <select value={rombelFilter} onChange={(event) => setRombelFilter(event.target.value)} aria-label="Filter rombel" className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900">
              <option value="">Semua rombel</option>
              {filterOptions.rombel.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            {(search || jenjangFilter || jurusanFilter || tingkatFilter || rombelFilter) && (
              <button type="button" onClick={() => { setSearch(""); setJenjangFilter(""); setJurusanFilter(""); setTingkatFilter(""); setRombelFilter(""); }} className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600">
                Reset filter
              </button>
            )}
            <button type="button" onClick={exportClasses} className="rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-600">Ekspor CSV</button>
          </div>
        </div>
        {!visibleClasses.length ? (
          <p className="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
            {classes.length ? "Kelas tidak ditemukan." : "Belum ada kelas pembelajaran. Buat rombel, lalu buat kelas dari halaman ini."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-700 dark:text-gray-300">
                <tr>
                  <th className="px-4 py-3">Nama Kelas</th>
                  <th className="px-4 py-3">Jenjang / Jurusan</th>
                  <th className="px-4 py-3">Tingkat / Rombel</th>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Guru / Mapel</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visibleClasses.map((item) => (
                  <tr key={item.id} className="border-t border-gray-100 dark:border-gray-700">
                    <td className="px-4 py-3 font-medium">
                      {editingId === item.id ? (
                        <form onSubmit={(event) => renameClass(event, item.id)} className="flex min-w-56 gap-2">
                          <input value={editingTitle} onChange={(event) => setEditingTitle(event.target.value)} required maxLength={150} aria-label="Nama kelas baru" className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1.5 dark:border-gray-600 dark:bg-gray-900" />
                          <button disabled={busy} className="text-brand hover:underline disabled:opacity-50">Simpan</button>
                          <button type="button" onClick={() => setEditingId("")} className="text-gray-500 hover:underline dark:text-gray-400">Batal</button>
                        </form>
                      ) : <Link href={`${basePath}/kelas/${item.id}`} className="text-brand hover:underline">{item.judul}</Link>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block">{item.jenjang || "—"}</span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">{item.jurusan || "Tanpa jurusan"}</span>
                    </td>
                    <td className="px-4 py-3">{item.tingkat ?? "—"} / {item.rombel || "—"}</td>
                    <td className="px-4 py-3">{item.students}</td>
                    <td className="px-4 py-3">{item.assignments}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {editingId !== item.id && (
                        <div className="flex gap-3">
                          <Link href={`${basePath}/kelas/${item.id}`} className="font-medium text-brand hover:underline">Detail</Link>
                          <button type="button" onClick={() => { setEditingId(item.id); setEditingTitle(item.judul); }} className="font-medium text-brand hover:underline">Ubah</button>
                          <button type="button" disabled={busy || item.usageCount > 0} title={item.usageCount > 0 ? "Kelas masih memiliki relasi" : undefined} onClick={() => deleteClass(item)} className="font-medium text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-40">Hapus</button>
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
