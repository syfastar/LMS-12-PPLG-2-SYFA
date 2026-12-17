"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type ContentRow = Record<string, string | number>;
type Option = { id: string; label: string };

export default function PrismaContentLibrary({
  resource,
  title,
  rows,
  classes,
}: {
  resource: "materi" | "tugas" | "asesmen";
  title: string;
  rows: ContentRow[];
  classes: Option[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [menuId, setMenuId] = useState("");
  const [editingId, setEditingId] = useState("");
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleteAllText, setDeleteAllText] = useState("");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) => Object.values(row).some((value) =>
      String(value).toLocaleLowerCase("id-ID").includes(query),
    ));
  }, [rows, search]);

  function openEdit(row: ContentRow) {
    setEditingId(String(row.ID || ""));
    setTargetIds([]);
    setMenuId("");
    setError("");
  }

  async function updateContent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId) return;
    const formData = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/content/${resource}/${editingId}`, {
        method: "PATCH",
        body: formData,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Perubahan gagal disimpan.");
      setEditingId("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Perubahan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteContent(id: string) {
    if (!window.confirm(`Hapus ${title.toLowerCase()} ini?`)) return;
    setError("");
    const response = await fetch(`/api/admin/content/${resource}/${id}`, { method: "DELETE" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(payload.error || "Konten gagal dihapus.");
      return;
    }
    setMenuId("");
    router.refresh();
  }

  async function deleteAll() {
    const phrase = `HAPUS SEMUA ${resource.toUpperCase()}`;
    if (deleteAllText !== phrase) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/content/${resource}/bulk?confirmation=${encodeURIComponent(deleteAllText)}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Konten gagal dihapus.");
      setDeleteAllOpen(false);
      setDeleteAllText("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Konten gagal dihapus.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="space-y-5 p-4 sm:p-6 md:p-8">
      <header className="rounded-2xl border border-brand/10 bg-gradient-to-br from-white via-white to-brand-light/50 p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">Ruang pembelajaran</p>
            <h1 className="mt-2 text-2xl font-semibold">{title}</h1>
          </div>
          {!!rows.length && (
            <button type="button" onClick={() => setDeleteAllOpen(true)} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
              Hapus semua {resource}
            </button>
          )}
        </div>
      </header>
      <section className="space-y-4">
        <label className="block sm:max-w-md">
          <span className="sr-only">Cari {title}</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder={`Cari ${title.toLowerCase()}...`} className="w-full rounded-xl border px-3 py-2.5 text-sm" />
        </label>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-gray-500">Belum ada {title.toLowerCase()}.</div>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          {filtered.map((row) => {
            const id = String(row.ID || "");
            return (
              <article key={id} className="relative rounded-2xl border bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand">{String(row.Mapel || "Tanpa mata pelajaran")}</p>
                    <h2 className="mt-1 break-words text-lg font-semibold">{String(row.Judul || "Tanpa judul")}</h2>
                  </div>
                  <button type="button" onClick={() => setMenuId(menuId === id ? "" : id)} className="rounded-lg border px-3 py-1.5 text-lg leading-none" aria-label="Opsi">•••</button>
                </div>
                {menuId === id && (
                  <div className="absolute right-4 top-14 z-10 w-44 rounded-xl border bg-white p-1.5 shadow-xl">
                    <button type="button" onClick={() => openEdit(row)} className="block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-gray-50">Edit & kirim ke kelas</button>
                    <button type="button" onClick={() => deleteContent(id)} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50">Hapus</button>
                  </div>
                )}
                <dl className="mt-4 grid gap-2 text-sm text-gray-600 sm:grid-cols-2">
                  {Object.entries(row).filter(([key]) => !["ID", "Judul", "Mapel", "Guru", "Tautan", "Detail"].includes(key)).map(([key, value]) => (
                    <div key={key}><dt className="text-xs text-gray-400">{key}</dt><dd className="mt-0.5">{String(value || "—")}</dd></div>
                  ))}
                </dl>
              </article>
            );
          })}
        </div>
      </section>

      {editingId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup" onClick={() => setEditingId("")} className="absolute inset-0 bg-black/50" />
          <form onSubmit={updateContent} className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <h2 className="text-lg font-semibold">Edit & kirim ke kelas</h2>
            <div className="mt-4 space-y-4">
              <label className="block text-sm">Judul
                <input name="judul" defaultValue={String(rows.find((row) => String(row.ID) === editingId)?.Judul || "")} required maxLength={255} className="mt-1 w-full rounded-lg border p-2.5" />
              </label>
              <label className="block text-sm">Target kelas (kosongkan jika tidak ingin ditargetkan)
                <select name="kelasIds" multiple size={Math.min(Math.max(classes.length, 2), 6)} value={targetIds} onChange={(event) => setTargetIds(Array.from(event.target.selectedOptions, (option) => option.value))} className="mt-1 w-full rounded-lg border p-2">
                  {classes.map((kelas) => <option key={kelas.id} value={kelas.id}>{kelas.label}</option>)}
                </select>
              </label>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditingId("")} className="rounded-lg border px-4 py-2 text-sm">Batal</button>
              <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm text-white">{saving ? "Menyimpan..." : "Simpan"}</button>
            </div>
          </form>
        </div>
      )}
      {deleteAllOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup konfirmasi" onClick={() => setDeleteAllOpen(false)} className="absolute inset-0 bg-black/50" />
          <section role="dialog" aria-modal="true" aria-labelledby="delete-all-content-title" className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="delete-all-content-title" className="text-lg font-semibold">Konfirmasi hapus massal</h2>
            <p className="mt-3 text-sm text-red-700">
              Semua {resource} milik akun ini beserta lampiran, target kelas, akses siswa, percobaan, dan jawaban terkait akan dihapus.
            </p>
            <label className="mt-4 block text-sm">
              Ketik <strong>HAPUS SEMUA {resource.toUpperCase()}</strong>
              <input value={deleteAllText} onChange={(event) => setDeleteAllText(event.target.value)} className="mt-2 w-full rounded-lg border px-3 py-2.5" />
            </label>
            {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteAllOpen(false)} className="rounded-lg border px-4 py-2 text-sm">Batal</button>
              <button type="button" disabled={saving || deleteAllText !== `HAPUS SEMUA ${resource.toUpperCase()}`} onClick={deleteAll} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
                {saving ? "Menghapus..." : "Hapus semua"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
