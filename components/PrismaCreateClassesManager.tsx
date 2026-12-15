"use client";

import Link from "next/link";
import { useState } from "react";

type AvailableRombel = {
  id: string;
  label: string;
  jenjang: string;
  tingkat: number | null;
  rombel: string | null;
  jurusan: string | null;
  students: number;
};

async function postAction(data: Record<string, unknown>) {
  const response = await fetch("/api/admin/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Kelas gagal dibuat.");
  return result;
}

export default function PrismaCreateClassesManager({
  initialRombels,
  basePath,
  invalidCount = 0,
}: {
  initialRombels: AvailableRombel[];
  basePath: string;
  invalidCount?: number;
}) {
  const [rombels, setRombels] = useState(initialRombels);
  const [selectedId, setSelectedId] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function toggleSelected(id: string) {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  }

  async function createClasses(referenceIds: string[]) {
    if (!referenceIds.length) return;
    if (referenceIds.length > 1 && !window.confirm(`Buat ${referenceIds.length} kelas pembelajaran dari rombel terpilih? Siswa terkait akan disinkronkan ke kelas masing-masing.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await postAction({ action: "bulk-create-classes-from-references", referenceIds });
      setRombels((current) => current.filter((item) => !referenceIds.includes(item.id)));
      setSelectedIds([]);
      setSelectedId("");
      setMessage(`${result.created} kelas dibuat; ${result.existing} kelas sudah ada.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kelas gagal dibuat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="buat-kelas" className="space-y-6 p-4 sm:p-6 md:p-8 dark:text-gray-100">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:to-gray-900">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Manajemen Sekolah</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Buat Kelas Pembelajaran</h1>
        <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-300">
          Buat ruang kelas dari rombel. Siswa yang sudah ditetapkan ke rombel akan otomatis dimasukkan ke kelasnya.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`${basePath}/kelas`} className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-600">Lihat Daftar Kelas</Link>
          <Link href={`${basePath}/rombel#rombel`} className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-600">Kelola Rombel</Link>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      {invalidCount > 0 && rombels.length > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {invalidCount} rombel lama belum memiliki jenjang/tingkat/nama yang valid dan tidak dapat dibuat sebagai kelas sampai diperbaiki di bagian Rombel.
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-gray-700">
          <div>
            <h2 className="font-semibold">Rombel yang belum memiliki kelas</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{rombels.length} rombel menunggu dibuatkan ruang kelas.</p>
          </div>
          {!!rombels.length && (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy || !selectedIds.length} onClick={() => createClasses(selectedIds)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-gray-600">
                Buat pilihan ({selectedIds.length})
              </button>
              <button type="button" disabled={busy} onClick={() => createClasses(rombels.map((item) => item.id))} className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
                {busy ? "Memproses..." : "Buat semua yang belum ada"}
              </button>
            </div>
          )}
        </div>

        {!rombels.length ? (
          <div className="p-10 text-center">
            <p className="font-medium">{invalidCount ? "Ada rombel yang perlu diperbaiki sebelum dibuatkan kelas." : "Semua rombel sudah memiliki kelas pembelajaran."}</p>
            {invalidCount > 0 && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">{invalidCount} rombel belum memiliki jenjang, tingkat, atau nama rombel yang valid.</p>}
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Untuk membuat kelas baru, tambahkan rombel terlebih dahulu.</p>
            <Link href={`${basePath}/rombel#rombel`} className="mt-4 inline-flex rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white">Periksa Rombel</Link>
          </div>
        ) : (
          <>
          <div className="grid gap-3 border-b border-gray-100 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end dark:border-gray-700">
            <label className="block text-sm">Pilih rombel untuk dibuatkan kelas
              <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900">
                <option value="">Pilih rombel...</option>
                {rombels.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.students} siswa</option>)}
              </select>
            </label>
            <button type="button" disabled={busy || !selectedId} onClick={() => createClasses([selectedId])} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
              Buat kelas terpilih
            </button>
            {selectedId && (() => {
              const selected = rombels.find((item) => item.id === selectedId);
              return selected ? (
                <div className="rounded-lg bg-brand-light/50 p-3 text-sm sm:col-span-2 dark:bg-gray-700">
                  <span className="font-medium">Pratinjau kelas:</span> {selected.jenjang} · Kelas {selected.tingkat ?? "—"} · {selected.jurusan || "Tanpa jurusan"} · Rombel {selected.rombel || "—"}
                </div>
              ) : null;
            })()}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-700 dark:text-gray-300">
                <tr>
                  <th className="w-12 px-4 py-3"><span className="sr-only">Pilih</span></th>
                  <th className="px-4 py-3">Nama Rombel</th>
                  <th className="px-4 py-3">Jenjang / Jurusan</th>
                  <th className="px-4 py-3">Tingkat / Rombel</th>
                  <th className="px-4 py-3">Jumlah Siswa</th>
                  <th className="px-4 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rombels.map((item) => (
                  <tr key={item.id} className="border-t border-gray-100 dark:border-gray-700">
                    <td className="px-4 py-3">
                      <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggleSelected(item.id)} aria-label={`Pilih ${item.label}`} className="h-4 w-4 accent-brand" />
                    </td>
                    <td className="px-4 py-3 font-medium">{item.label}</td>
                    <td className="px-4 py-3">{item.jenjang}<span className="block text-xs text-gray-500 dark:text-gray-400">{item.jurusan || "Tanpa jurusan"}</span></td>
                    <td className="px-4 py-3">{item.tingkat ?? "—"} / {item.rombel || "—"}</td>
                    <td className="px-4 py-3">{item.students}</td>
                    <td className="px-4 py-3">
                      <button type="button" disabled={busy} onClick={() => createClasses([item.id])} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-700">Buat Kelas</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </section>
  );
}
