"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type Option = { id: string; label: string };
type Resource = "materi" | "tugas" | "asesmen";

export default function PrismaContentManager({
  resource,
  classes,
  subjects,
}: {
  resource: Resource;
  classes: Option[];
  subjects: Option[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setMessage("");
    const formData = new FormData(form);
    const classSelect = form.elements.namedItem("kelasIds") as HTMLSelectElement | null;
    const publishedAt = String(formData.get("publishedAt") || "");
    const deadlineAt = String(formData.get("deadlineAt") || "");
    const payload: Record<string, unknown> = {
      judul: formData.get("judul"),
      deskripsi: formData.get("deskripsi"),
      mapelId: formData.get("mapelId"),
      kelasIds: classSelect ? Array.from(classSelect.selectedOptions, (option) => option.value) : [],
      publishedAt: publishedAt ? new Date(publishedAt).toISOString() : null,
      deadlineAt: deadlineAt ? new Date(deadlineAt).toISOString() : null,
    };
    if (resource === "materi") {
      payload.tipe = formData.get("tipe");
      payload.url = formData.get("url");
    }
    if (resource === "asesmen") {
      payload.tipe = formData.get("tipe");
      payload.durasiMenit = formData.get("durasiMenit");
    }

    try {
      const response = await fetch(`/api/admin/content/${resource}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Konten gagal dibuat.");
      form.reset();
      setMessage(`${resource === "materi" ? "Materi" : resource === "tugas" ? "Tugas" : "Asesmen"} berhasil dibuat.`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Konten gagal dibuat.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 grid gap-3 rounded-xl border bg-white p-5 md:grid-cols-2">
      <h2 className="font-semibold md:col-span-2">Buat {resource === "materi" ? "Materi" : resource === "tugas" ? "Tugas" : "Asesmen"}</h2>
      <label className="text-sm">Judul
        <input name="judul" required maxLength={255} className="mt-1 w-full rounded-lg border p-2" />
      </label>
      <label className="text-sm">Mata Pelajaran
        <select name="mapelId" className="mt-1 w-full rounded-lg border p-2">
          <option value="">Pilih mapel (opsional)</option>
          {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.label}</option>)}
        </select>
      </label>
      {resource === "materi" && <>
        <label className="text-sm">Jenis materi
          <select name="tipe" className="mt-1 w-full rounded-lg border p-2"><option value="LINK">Tautan</option><option value="FILE">Berkas</option></select>
        </label>
        <label className="text-sm">URL HTTPS / URL berkas Lumina
          <input name="url" type="url" required maxLength={1000} placeholder="https://..." className="mt-1 w-full rounded-lg border p-2" />
        </label>
      </>}
      {resource === "asesmen" && <>
        <label className="text-sm">Tipe
          <select name="tipe" required className="mt-1 w-full rounded-lg border p-2"><option value="UJIAN">Ujian</option><option value="KUIS">Kuis</option></select>
        </label>
        <label className="text-sm">Durasi (menit, opsional)
          <input name="durasiMenit" type="number" min={1} max={600} className="mt-1 w-full rounded-lg border p-2" />
        </label>
      </>}
      {resource !== "materi" && <>
        <label className="text-sm">Waktu publikasi (kosong = terbit sekarang)
          <input name="publishedAt" type="datetime-local" className="mt-1 w-full rounded-lg border p-2" />
        </label>
        <label className="text-sm">Deadline (opsional)
          <input name="deadlineAt" type="datetime-local" className="mt-1 w-full rounded-lg border p-2" />
        </label>
      </>}
      <label className="text-sm md:col-span-2">Target kelas (pilih satu atau lebih)
        <select name="kelasIds" required multiple size={Math.min(Math.max(classes.length, 2), 6)} className="mt-1 w-full rounded-lg border p-2">
          {classes.map((kelas) => <option key={kelas.id} value={kelas.id}>{kelas.label}</option>)}
        </select>
      </label>
      <label className="text-sm md:col-span-2">{resource === "materi" ? "Deskripsi" : "Instruksi"}
        <textarea name="deskripsi" rows={3} maxLength={20000} className="mt-1 w-full rounded-lg border p-2" />
      </label>
      {error && <p role="alert" className="text-sm text-status-pending md:col-span-2">{error}</p>}
      {message && <p role="status" className="text-sm text-status-done md:col-span-2">{message}</p>}
      <div className="md:col-span-2">
        <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {saving ? "Menyimpan..." : "Buat"}
        </button>
      </div>
    </form>
  );
}
