"use client";

import { useMemo, useState } from "react";
import { formatTanggalJam } from "@/lib/format";

export default function PenilaianList({ initialItems }) {
  const [items, setItems] = useState(initialItems);
  const [drafts, setDrafts] = useState({});
  const [tugasFilter, setTugasFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("belum"); // belum | sudah | semua
  const [savingId, setSavingId] = useState(null);
  const [errors, setErrors] = useState({});

  const tugasOptions = useMemo(() => {
    const map = new Map();
    for (const it of initialItems) map.set(it.tugasId, it.tugasJudul);
    return [...map.entries()];
  }, [initialItems]);

  const visible = items.filter((it) => {
    if (tugasFilter && it.tugasId !== tugasFilter) return false;
    if (statusFilter === "belum" && it.nilai != null) return false;
    if (statusFilter === "sudah" && it.nilai == null) return false;
    return true;
  });

  function draftValue(it) {
    if (drafts[it.id] !== undefined) return drafts[it.id];
    return it.nilai == null ? "" : String(it.nilai);
  }

  async function simpan(it) {
    const raw = draftValue(it).trim();
    setSavingId(it.id);
    setErrors((prev) => ({ ...prev, [it.id]: "" }));
    try {
      const res = await fetch(`/api/penilaian/${it.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nilai: raw === "" ? null : Number(raw) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan nilai");
      setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, nilai: data.nilai } : x)));
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[it.id];
        return next;
      });
    } catch (err) {
      setErrors((prev) => ({ ...prev, [it.id]: err.message }));
    } finally {
      setSavingId(null);
    }
  }

  const selectClass =
    "border rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-brand";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select className={selectClass} value={tugasFilter} onChange={(e) => setTugasFilter(e.target.value)}>
          <option value="">Semua tugas</option>
          {tugasOptions.map(([id, judul]) => (
            <option key={id} value={id}>
              {judul}
            </option>
          ))}
        </select>
        <select className={selectClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="belum">Belum dinilai</option>
          <option value="sudah">Sudah dinilai</option>
          <option value="semua">Semua</option>
        </select>
        <p className="text-sm text-gray-400">{visible.length} pengumpulan</p>
      </div>

      <div className="space-y-4">
        {visible.map((it) => (
          <div key={it.id} className="bg-white rounded-xl border p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium">
                  {it.siswaNama}{" "}
                  <span className="text-xs text-gray-400 font-normal">
                    NIS {it.nis} · {it.kelas}
                  </span>
                </p>
                <p className="text-sm text-gray-600">{it.tugasJudul}</p>
                <p className="text-xs text-gray-400">
                  {it.mataPelajaran} · dikumpulkan {formatTanggalJam(it.dikumpulkanPada)}
                </p>
              </div>
              <span
                className={`shrink-0 text-xs px-2 py-1 rounded-full ${
                  it.nilai == null
                    ? "bg-status-progress/10 text-status-progress"
                    : "bg-status-done/10 text-status-done"
                }`}
              >
                {it.nilai == null ? "Belum dinilai" : `Nilai: ${it.nilai}`}
              </span>
            </div>

            <div className="mt-3 rounded-lg bg-gray-50 border p-3 text-sm">
              {it.isiJawaban ? (
                /^https?:\/\/\S+$/.test(it.isiJawaban) ? (
                  <a
                    href={it.isiJawaban}
                    target="_blank"
                    rel="noreferrer"
                    className="text-brand hover:text-brand-dark break-all"
                  >
                    {it.isiJawaban}
                  </a>
                ) : (
                  <p className="whitespace-pre-wrap break-words">{it.isiJawaban}</p>
                )
              ) : (
                <p className="text-gray-400">(tidak ada teks jawaban)</p>
              )}
              {it.berkasUrl && (
                <a
                  href={it.berkasUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block mt-2 text-brand hover:text-brand-dark"
                >
                  📎 {it.berkasNama || "Lampiran"}
                </a>
              )}
            </div>

            <div className="mt-3 flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                placeholder="0–100"
                value={draftValue(it)}
                onChange={(e) => setDrafts((prev) => ({ ...prev, [it.id]: e.target.value }))}
                className="w-28 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand"
              />
              <button
                onClick={() => simpan(it)}
                disabled={savingId === it.id}
                className="bg-brand text-white text-sm px-4 py-2 rounded-lg hover:bg-brand-dark disabled:opacity-50"
              >
                {savingId === it.id ? "Menyimpan..." : "Simpan nilai"}
              </button>
              {errors[it.id] && <p className="text-sm text-status-pending">{errors[it.id]}</p>}
            </div>
          </div>
        ))}
        {visible.length === 0 && <p className="text-gray-400">Tidak ada pengumpulan untuk filter ini.</p>}
      </div>
    </div>
  );
}
