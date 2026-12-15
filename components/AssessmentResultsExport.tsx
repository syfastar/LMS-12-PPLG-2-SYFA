"use client";

import { downloadXlsx } from "@/components/xlsxDownload";

export type AssessmentResultRow = {
  nama: string;
  nis: string;
  kelas: string;
  nilai: number | null;
  benar: number | null;
  jumlahSoal: number | null;
  dikumpulkan: string;
};

function filenamePart(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "asesmen";
}

export default function AssessmentResultsExport({
  title,
  rows,
}: {
  title: string;
  rows: AssessmentResultRow[];
}) {
  function printResults() {
    const cleanup = () => delete document.body.dataset.printTarget;
    document.body.dataset.printTarget = "assessment-results";
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
  }

  function exportExcel() {
    downloadXlsx(
      `nilai-${filenamePart(title)}.xlsx`,
      ["Nama Siswa", "NIS", "Kelas", "Nilai", "Jawaban Benar", "Jumlah Soal", "Waktu Pengumpulan"],
      rows.map((row) => [row.nama, row.nis, row.kelas, row.nilai, row.benar, row.jumlahSoal, row.dikumpulkan]),
    );
  }

  return (
    <section className="space-y-3 rounded-xl border bg-white p-5">
      <style>{`
        @media print {
          body[data-print-target="assessment-results"] * { visibility: hidden !important; }
          body[data-print-target="assessment-results"] #assessment-results-print,
          body[data-print-target="assessment-results"] #assessment-results-print * { visibility: visible !important; }
          #assessment-results-print { position: absolute; inset: 0 auto auto 0; width: 100%; padding: 16px; }
          #assessment-results-print table { width: 100%; border-collapse: collapse; font-size: 10pt; }
          #assessment-results-print th, #assessment-results-print td { border: 1px solid #777; padding: 6px; text-align: left; }
          #assessment-results-print h2 { font-size: 16pt; font-weight: bold; margin-bottom: 12px; }
          #assessment-results-print .empty-state { padding: 12px 0; }
        }
      `}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="font-semibold">Nilai Siswa</h2>
          <p className="text-sm text-gray-500">{rows.length} pengumpulan</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportExcel} disabled={rows.length === 0} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">
            Ekspor Excel (.xlsx)
          </button>
          <button type="button" onClick={printResults} disabled={rows.length === 0} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">
            Cetak / Simpan PDF
          </button>
        </div>
      </div>
      <div id="assessment-results-print">
        <h2 className="hidden print:block">{title} — Nilai Siswa</h2>
        {rows.length === 0 ? (
          <p className="empty-state text-sm text-gray-500">Belum ada hasil asesmen yang dikumpulkan.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="p-3">Nama Siswa</th>
                  <th className="p-3">NIS</th>
                  <th className="p-3">Kelas</th>
                  <th className="p-3">Nilai</th>
                  <th className="p-3">Benar / Soal</th>
                  <th className="p-3">Waktu Pengumpulan</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={`${row.nis}-${index}`} className="border-t">
                    <td className="p-3">{row.nama}</td>
                    <td className="p-3">{row.nis || "—"}</td>
                    <td className="p-3">{row.kelas || "—"}</td>
                    <td className="p-3">{row.nilai ?? "Belum dinilai"}</td>
                    <td className="p-3">{row.benar == null || row.jumlahSoal == null ? "—" : `${row.benar} / ${row.jumlahSoal}`}</td>
                    <td className="p-3">{row.dikumpulkan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
