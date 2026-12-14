"use client";

import { FormEvent, useState } from "react";

type InitialData = {
  classes: Array<{ id: string; judul: string; label: string; siswa: number; assignments: number }>;
  references: Array<{ id: string; label: string; jenjang: string; tingkat: number | null; rombel: string | null; jurusan: string; kelas: string }>;
  subjects: Array<{ id: string; nama: string }>;
  teachers: Array<{ id: string; nama: string }>;
};

async function postAction(data: Record<string, string>) {
  const response = await fetch("/api/admin/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Aksi gagal.");
  return result;
}

export default function PrismaClassManager({ initialData }: { initialData: InitialData }) {
  const [data, setData] = useState(initialData);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setError("");
    setMessage("");
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      await postAction({ action, ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value)])) });
      if (action === "create-class" || action === "create-subject") {
        const response = await fetch("/api/admin/structure");
        const refreshed = await response.json();
        if (!response.ok) throw new Error(refreshed.error || "Data gagal dimuat ulang.");
        setData({
          classes: refreshed.classes.map((item) => ({
            id: item.id, judul: item.judul, label: item.kelasReferensi?.label || "Belum dipetakan",
            siswa: item._count.siswa, assignments: item._count.guruMapel,
          })),
          references: refreshed.references.map((item) => ({
            id: item.id, label: item.label, jenjang: item.jenjang, tingkat: item.tingkat,
            rombel: item.rombel, jurusan: item.jurusan?.nama || "—", kelas: item.kelas?.judul || "—",
          })),
          subjects: refreshed.subjects,
          teachers: refreshed.teachers,
        });
      } else {
        setMessage("Penugasan berhasil disimpan.");
      }
      form.reset();
      setMessage(action === "create-class" ? "Rombel dan ruang kelas berhasil dibuat." : action === "create-subject" ? "Mata pelajaran tersimpan." : "Penugasan berhasil disimpan.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Aksi gagal.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={(event) => handleSubmit(event, "create-class")} className="space-y-3 rounded-xl border bg-white p-5">
          <h2 className="font-semibold">Buat Rombel & Kelas</h2>
          <label className="block text-sm">Jenjang<input name="jenjang" required maxLength={50} placeholder="SMK" className="mt-1 w-full rounded-lg border p-2" /></label>
          <label className="block text-sm">Jurusan<input name="jurusan" required maxLength={150} className="mt-1 w-full rounded-lg border p-2" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm">Tingkat<input name="tingkat" type="number" min={1} required className="mt-1 w-full rounded-lg border p-2" /></label>
            <label className="text-sm">Rombel<input name="rombel" required maxLength={50} placeholder="2" className="mt-1 w-full rounded-lg border p-2" /></label>
          </div>
          <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">Buat Kelas</button>
        </form>

        <form onSubmit={(event) => handleSubmit(event, "create-subject")} className="space-y-3 rounded-xl border bg-white p-5">
          <h2 className="font-semibold">Tambah Mata Pelajaran</h2>
          <label className="block text-sm">Nama mapel<input name="nama" required maxLength={150} className="mt-1 w-full rounded-lg border p-2" /></label>
          <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">Simpan Mapel</button>
        </form>

        <form onSubmit={(event) => handleSubmit(event, "assign-teacher")} className="space-y-3 rounded-xl border bg-white p-5 lg:col-span-2">
          <h2 className="font-semibold">Tugaskan Guru ke Kelas & Mapel</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-sm">Kelas<select name="kelasId" required className="mt-1 w-full rounded-lg border p-2">
              <option value="">Pilih kelas</option>
              {data.classes.map((item) => <option key={item.id} value={item.id}>{item.judul}</option>)}
            </select></label>
            <label className="text-sm">Guru<select name="guruId" required className="mt-1 w-full rounded-lg border p-2">
              <option value="">Pilih Guru</option>
              {data.teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.nama}</option>)}
            </select></label>
            <label className="text-sm">Mapel<select name="mapelId" required className="mt-1 w-full rounded-lg border p-2">
              <option value="">Pilih mapel</option>
              {data.subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.nama}</option>)}
            </select></label>
          </div>
          <button disabled={saving} className="rounded-lg bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">Simpan Penugasan</button>
        </form>
      </section>

      {error && <p role="alert" className="text-sm text-status-pending">{error}</p>}
      {message && <p role="status" className="text-sm text-status-done">{message}</p>}

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="overflow-x-auto rounded-xl border bg-white">
          <h2 className="p-4 font-semibold">Daftar Kelas</h2>
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500"><tr><th className="p-3">Kelas</th><th className="p-3">Rombel</th><th className="p-3">Siswa</th><th className="p-3">Guru/Mapel</th></tr></thead>
            <tbody>{data.classes.map((item) => <tr key={item.id} className="border-t"><td className="p-3">{item.judul}</td><td className="p-3">{item.label}</td><td className="p-3">{item.siswa}</td><td className="p-3">{item.assignments}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="overflow-x-auto rounded-xl border bg-white">
          <h2 className="p-4 font-semibold">Struktur Jurusan & Rombel</h2>
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500"><tr><th className="p-3">Label</th><th className="p-3">Jenjang</th><th className="p-3">Jurusan</th><th className="p-3">Kelas</th></tr></thead>
            <tbody>{data.references.map((item) => <tr key={item.id} className="border-t"><td className="p-3">{item.label}</td><td className="p-3">{item.jenjang}</td><td className="p-3">{item.jurusan}</td><td className="p-3">{item.kelas}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
