"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { downloadCsv } from "@/components/csvDownload";

type SchoolClass = {
  id: string;
  judul: string;
  deskripsi: string | null;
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
  const [menuId, setMenuId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleteAllText, setDeleteAllText] = useState("");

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
      deskripsi: string | null;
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
      deskripsi: item.deskripsi,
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

  async function deleteAllClasses() {
    if (deleteAllText !== "HAPUS SEMUA KELAS") return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await postAction({ action: "delete-all-classes", confirmation: deleteAllText });
      await refreshClasses();
      setDeleteAllOpen(false);
      setDeleteAllText("");
      setMessage(`${result.deleted} kelas berhasil dihapus.`);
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
        <div className="flex flex-wrap gap-2">
          <Link href={`${basePath}/buat-kelas`} className="w-fit rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-dark">
            Buat Kelas dari Rombel
          </Link>
          {!!classes.length && (
            <button type="button" onClick={() => setDeleteAllOpen(true)} className="rounded-lg border border-red-300 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-800">
              Hapus semua kelas
            </button>
          )}
        </div>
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
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleClasses.map((item) => (
              <article key={item.id} className="relative flex min-h-40 flex-col overflow-visible rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    {editingId === item.id ? (
                      <form onSubmit={(event) => renameClass(event, item.id)} className="space-y-2">
                        <input value={editingTitle} onChange={(event) => setEditingTitle(event.target.value)} required maxLength={150} aria-label="Nama kelas baru" className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 dark:border-gray-600 dark:bg-gray-900" />
                        <div className="flex gap-3 text-sm">
                          <button disabled={busy} className="font-medium text-brand hover:underline disabled:opacity-50">Simpan</button>
                          <button type="button" onClick={() => setEditingId("")} className="text-gray-500 hover:underline dark:text-gray-400">Batal</button>
                        </div>
                      </form>
                    ) : (
                      <Link href={`${basePath}/kelas/${item.id}`} className="font-semibold text-gray-900 hover:text-brand dark:text-gray-100">{item.judul}</Link>
                    )}
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      {item.jenjang || "Jenjang belum diatur"}{item.jurusan ? ` · ${item.jurusan}` : ""}
                    </p>
                    {(item.tingkat || item.rombel) && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Tingkat {item.tingkat ?? "—"} · Rombel {item.rombel || "—"}</p>}
                  </div>
                  <div className="relative">
                    <button type="button" onClick={() => setMenuId(menuId === item.id ? "" : item.id)} aria-label={`Opsi kelas ${item.judul}`} className="rounded-lg border px-2.5 py-1 text-lg leading-none dark:border-gray-600">⋮</button>
                    {menuId === item.id && (
                      <div className="absolute right-0 top-10 z-20 w-40 rounded-xl border bg-white p-1.5 shadow-xl dark:border-gray-600 dark:bg-gray-800">
                        <Link href={`${basePath}/kelas/${item.id}`} onClick={() => setMenuId("")} className="block rounded-lg px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700">Lihat kelas</Link>
                        <button type="button" onClick={() => { setEditingId(item.id); setEditingTitle(item.judul); setMenuId(""); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-700">Ubah nama</button>
                        <button type="button" disabled={busy || item.usageCount > 0} title={item.usageCount > 0 ? "Kelas masih memiliki relasi" : undefined} onClick={() => { setMenuId(""); void deleteClass(item); }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:opacity-40 dark:hover:bg-red-950/30">Hapus</button>
                      </div>
                    )}
                  </div>
                </div>
                <p className="px-4 pb-4 text-sm italic text-gray-500 dark:text-gray-400">{item.deskripsi || "Belum ada deskripsi."}</p>
                <div className="mt-auto flex flex-wrap gap-2 border-t border-gray-100 px-4 py-3 text-xs dark:border-gray-700">
                  <span className="rounded-full bg-brand-light px-2.5 py-1 text-brand-dark">{item.students} siswa</span>
                  <span className="rounded-full bg-gray-100 px-2.5 py-1 text-gray-600 dark:bg-gray-700 dark:text-gray-300">{item.assignments} guru/mapel</span>
                  <Link href={`${basePath}/kelas/${item.id}`} className="ml-auto self-center font-medium text-brand hover:underline">Lihat kelas →</Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      {deleteAllOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup konfirmasi" onClick={() => setDeleteAllOpen(false)} className="absolute inset-0 bg-black/50" />
          <section role="dialog" aria-modal="true" aria-labelledby="delete-all-classes-title" className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-gray-800">
            <h2 id="delete-all-classes-title" className="text-lg font-semibold">Konfirmasi hapus massal</h2>
            <p className="mt-3 text-sm text-red-700">
              Semua kelas pembelajaran akan dihapus beserta relasi siswa, penugasan guru/mapel, pengumuman, dan target materi/tugas/asesmen.
            </p>
            <label className="mt-4 block text-sm">
              Ketik <strong>HAPUS SEMUA KELAS</strong>
              <input value={deleteAllText} onChange={(event) => setDeleteAllText(event.target.value)} className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
            </label>
            {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteAllOpen(false)} className="rounded-lg border px-4 py-2 text-sm dark:border-gray-600">Batal</button>
              <button type="button" disabled={busy || deleteAllText !== "HAPUS SEMUA KELAS"} onClick={deleteAllClasses} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
                {busy ? "Menghapus..." : "Hapus semua"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
