"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type ClassRow = {
  Kelas: string;
  Rombel: string;
  Siswa: number;
  "Penugasan Guru/Mapel": number;
  Detail: string;
};

export default function PrismaClassCards({ rows }: { rows: ClassRow[] }) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    if (!query) return rows;
    return rows.filter((row) =>
      [row.Kelas, row.Rombel, row.Siswa, row["Penugasan Guru/Mapel"]]
        .join(" ")
        .toLocaleLowerCase("id-ID")
        .includes(query),
    );
  }, [rows, search]);

  return (
    <main className="space-y-5 p-4 sm:p-6 md:p-8">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:via-gray-800 dark:to-gray-900/70">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Data Akademik</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">Kelas</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Pilih kartu kelas untuk membuka ruang kelas dan melihat aktivitasnya.</p>
      </header>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {filtered.length === rows.length ? `${rows.length} kelas` : `${filtered.length} dari ${rows.length} kelas`}
          </p>
          <label className="block w-full sm:max-w-sm">
            <span className="sr-only">Cari kelas</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari nama kelas atau rombel..."
              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15 dark:border-gray-700 dark:bg-gray-800"
            />
          </label>
        </div>

        {filtered.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((row) => (
              <article key={row.Detail} className="flex min-h-48 flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand">{row.Rombel}</p>
                <h2 className="mt-2 text-lg font-semibold text-gray-900 dark:text-gray-100">{row.Kelas}</h2>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-brand-light px-3 py-1 text-brand-dark">{row.Siswa} siswa</span>
                  <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-600 dark:bg-gray-700 dark:text-gray-300">{row["Penugasan Guru/Mapel"]} guru/mapel</span>
                </div>
                <Link href={row.Detail} className="mt-auto inline-flex w-fit rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">
                  Buka kelas
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
            {rows.length ? "Tidak ada kelas yang cocok dengan pencarian." : "Belum ada kelas yang tersedia."}
          </div>
        )}
      </section>
    </main>
  );
}
