"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type TableData = {
  title: string;
  rows: Array<Record<string, string | number>>;
};

export default function PrismaResourceTable({ data }: { data: TableData }) {
  const [search, setSearch] = useState("");
  const columns = data.rows.length ? Object.keys(data.rows[0]).filter((column) => column !== "ID") : [];
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    if (!query) return data.rows;
    return data.rows.filter((row) => Object.entries(row).some(([column, value]) =>
      column !== "ID" && String(value).toLocaleLowerCase("id-ID").includes(query),
    ));
  }, [data.rows, search]);

  return (
    <main className="space-y-5 p-4 sm:p-6 md:p-8">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand-light/50 p-5 shadow-sm sm:p-7 dark:from-gray-800 dark:via-gray-800 dark:to-gray-900/70">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Data Akademik</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">{data.title}</h1>
        <p className="mt-2 text-sm text-gray-600">
          {data.title === "Mata Pelajaran"
            ? "Daftar mata pelajaran yang tersedia untuk kegiatan belajar sekolah."
            : "Data ditampilkan sesuai cakupan akses akun."}
        </p>
      </header>
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="font-semibold text-gray-900">Daftar {data.title.toLocaleLowerCase("id-ID")}</h2>
            <p className="mt-1 text-xs text-gray-500">
              {filteredRows.length === data.rows.length
                ? `${data.rows.length} data tersedia`
                : `${filteredRows.length} dari ${data.rows.length} data`}
            </p>
          </div>
          <label className="block w-full sm:max-w-xs">
            <span className="sr-only">Cari {data.title}</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Cari ${data.title.toLocaleLowerCase("id-ID")}...`}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </label>
        </div>
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-light text-xl text-brand-dark" aria-hidden="true">⌕</span>
            <p className="mt-3 font-medium text-gray-800">{data.rows.length ? "Tidak ada data yang cocok" : "Belum ada data"}</p>
            <p className="mt-1 text-sm text-gray-500">{data.rows.length ? "Coba kata kunci lain." : "Data yang tersedia akan muncul di sini."}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50/80 text-xs uppercase tracking-wide text-gray-500">
                <tr>{columns.map((column) => <th key={column} className="whitespace-nowrap px-4 py-3.5 font-semibold">{column}</th>)}</tr>
              </thead>
              <tbody>
                {filteredRows.map((row, index) => (
                  <tr key={index} className="border-t border-gray-100 transition-colors hover:bg-gray-50/70">
                    {columns.map((column) => (
                      <td key={column} className="max-w-[30rem] whitespace-pre-wrap break-words px-4 py-3.5 text-gray-700">
                        {column === "Detail" && typeof row[column] === "string"
                          ? <Link href={String(row[column])} className="font-medium text-brand underline underline-offset-2">Buka detail</Link>
                          : String(row[column] ?? "—")}
                      </td>
                    ))}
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
