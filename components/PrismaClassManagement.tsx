"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import PrismaContentManager from "@/components/PrismaContentManager";

type TeacherAssignment = { id: string; teacher: string; subject: string };
type Student = { name: string; nis: string | null; status: string };

async function postAction(data: Record<string, unknown>) {
  const response = await fetch("/api/admin/structure", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "Perubahan kelas gagal disimpan.");
  return result;
}

export default function PrismaClassManagement({
  classId,
  title,
  description,
  students,
  assignments,
  teachers,
  subjects,
  contentClasses,
  contentSubjects,
  contentAssignments,
  canManageClass,
  canManageContent,
  unlinkedStudents,
}: {
  classId: string;
  title: string;
  description: string | null;
  students: Student[];
  assignments: TeacherAssignment[];
  teachers: Array<{ id: string; nama: string }>;
  subjects: Array<{ id: string; nama: string }>;
  contentClasses: Array<{ id: string; label: string }>;
  contentSubjects: Array<{ id: string; label: string }>;
  contentAssignments: Array<{ kelasId: string; mapelId: string }>;
  canManageClass: boolean;
  canManageContent: boolean;
  unlinkedStudents: number;
}) {
  const router = useRouter();
  const [name, setName] = useState(title);
  const [summary, setSummary] = useState(description || "");
  const [teacherId, setTeacherId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [contentModal, setContentModal] = useState<"pengumuman" | "materi" | "tugas" | "asesmen" | "kuis" | "">("");
  const [announcementAttachment, setAnnouncementAttachment] = useState<"none" | "file" | "link">("none");

  async function saveClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "update-class", id: classId, judul: name, deskripsi: summary });
      setMessage("Informasi kelas berhasil diperbarui.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Informasi kelas gagal diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  async function assignTeacher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "assign-teacher", kelasId: classId, guruId: teacherId, mapelId: subjectId });
      setTeacherId("");
      setSubjectId("");
      setMessage("Penugasan Guru dan mata pelajaran berhasil ditambahkan.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Penugasan gagal ditambahkan.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAssignment(assignmentId: string, label: string) {
    if (!window.confirm(`Hapus penugasan ${label} dari kelas ini?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await postAction({ action: "remove-teacher-assignment", assignmentId });
      setMessage("Penugasan berhasil dihapus.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Penugasan gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  async function syncStudents() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await postAction({ action: "sync-class-students", id: classId });
      setMessage(result.added ? `${result.added} siswa berhasil disinkronkan ke kelas.` : "Keanggotaan siswa sudah sinkron.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sinkronisasi siswa gagal.");
    } finally {
      setBusy(false);
    }
  }

  async function createAnnouncement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/kelas/${classId}/pengumuman`, {
        method: "POST",
        body: new FormData(event.currentTarget),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Pengumuman gagal dibuat.");
      setContentModal("");
      setAnnouncementAttachment("none");
      setMessage("Pengumuman berhasil dibuat.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Pengumuman gagal dibuat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {(error || message) && (
        <p role={error ? "alert" : "status"} className={`rounded-lg border p-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          {error || message}
        </p>
      )}

      {canManageClass && (
        <section className="grid gap-5 xl:grid-cols-2">
          <form onSubmit={saveClass} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div>
              <h2 className="font-semibold">Informasi Kelas</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Perbarui nama dan deskripsi yang terlihat oleh anggota kelas.</p>
            </div>
            <label className="block text-sm">Nama kelas
              <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={150} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
            </label>
            <label className="block text-sm">Deskripsi
              <textarea value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={5000} rows={4} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900" />
            </label>
            <button disabled={busy} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">Simpan perubahan</button>
          </form>

          <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div>
              <h2 className="font-semibold">Guru &amp; Mata Pelajaran</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Atur penanggung jawab pembelajaran untuk kelas ini.</p>
            </div>
            <form onSubmit={assignTeacher} className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Guru
                <select value={teacherId} onChange={(event) => setTeacherId(event.target.value)} required className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900">
                  <option value="">Pilih Guru</option>
                  {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.nama}</option>)}
                </select>
              </label>
              <label className="text-sm">Mata Pelajaran
                <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)} required className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 dark:border-gray-600 dark:bg-gray-900">
                  <option value="">Pilih mapel</option>
                  {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.nama}</option>)}
                </select>
              </label>
              <button disabled={busy || !teachers.length || !subjects.length} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 sm:col-span-2">Tambah Penugasan</button>
            </form>
            <ul className="divide-y divide-gray-100 dark:divide-gray-700">
              {assignments.map((assignment) => (
                <li key={assignment.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span><span className="font-medium">{assignment.teacher}</span><span className="ml-2 text-gray-500 dark:text-gray-400">{assignment.subject}</span></span>
                  <button type="button" disabled={busy} onClick={() => removeAssignment(assignment.id, `${assignment.teacher} — ${assignment.subject}`)} className="shrink-0 text-red-600 hover:underline disabled:opacity-50">Hapus</button>
                </li>
              ))}
              {!assignments.length && <li className="py-3 text-sm text-gray-500 dark:text-gray-400">Belum ada Guru atau mata pelajaran yang ditugaskan.</li>}
            </ul>
          </section>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5 dark:border-gray-700">
          <div>
            <h2 className="font-semibold">Anggota Siswa</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{students.length} siswa terhubung ke kelas.</p>
          </div>
          {canManageClass && (
            <button type="button" disabled={busy} onClick={syncStudents} className="rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:opacity-50 dark:border-gray-600">
              {unlinkedStudents > 0 ? `Sinkronkan ${unlinkedStudents} siswa` : "Sinkronkan Siswa"}
            </button>
          )}
        </div>
        {students.length ? (
          <ul className="grid gap-px bg-gray-100 sm:grid-cols-2 lg:grid-cols-3 dark:bg-gray-700">
            {students.map((student, index) => (
              <li key={`${student.nis || student.name}-${index}`} className="bg-white p-4 dark:bg-gray-800">
                <p className="font-medium">{student.name}</p>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{student.nis ? `NIS ${student.nis} · ` : ""}{student.status}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">Belum ada siswa pada kelas ini.</p>
        )}
      </section>

      {canManageContent && (
        <section className="space-y-3">
          <div>
            <h2 className="font-semibold">Buat Konten Kelas</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Buat pengumuman, materi, tugas, atau asesmen langsung dari kelas ini.</p>
          </div>
          <nav className="flex flex-wrap gap-2" aria-label="Buat konten kelas">
            <button type="button" onClick={() => setContentModal("pengumuman")} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white">+ Pengumuman</button>
            <button type="button" onClick={() => setContentModal("materi")} className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-600">+ Buat Konten</button>
            <button type="button" onClick={() => setContentModal("kuis")} className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-600">+ Kuis</button>
            <button type="button" onClick={() => setContentModal("asesmen")} className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-600">+ Ujian Online</button>
            <button type="button" onClick={() => setContentModal("tugas")} className="rounded-lg border border-gray-300 px-4 py-2 text-sm dark:border-gray-600">+ Tugas</button>
          </nav>
        </section>
      )}

      {contentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) setContentModal("");
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="class-content-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-gray-800">
            <header className="mb-4 flex items-center justify-between gap-3">
              <h2 id="class-content-title" className="text-lg font-semibold">
                {contentModal === "pengumuman" ? "Buat Pengumuman" : contentModal === "materi" ? "Buat Materi" : contentModal === "tugas" ? "Buat Tugas" : contentModal === "kuis" ? "Buat Kuis" : "Buat Ujian Online"}
              </h2>
              <button type="button" disabled={busy} onClick={() => setContentModal("")} aria-label="Tutup popup" className="rounded-lg px-2 py-1 text-gray-500 hover:bg-gray-100 disabled:opacity-50">✕</button>
            </header>
            {contentModal === "pengumuman" ? (
              <form onSubmit={createAnnouncement} className="space-y-4">
                <input type="hidden" name="kelasId" value={classId} />
                <label className="block text-sm">Isi pengumuman
                  <textarea name="isi" required maxLength={10000} rows={6} className="mt-1 w-full rounded-lg border p-3 dark:border-gray-600 dark:bg-gray-900" />
                </label>
                <label className="block text-sm">Lampiran (opsional)
                  <select value={announcementAttachment} onChange={(event) => setAnnouncementAttachment(event.target.value as "none" | "file" | "link")} className="mt-1 w-full rounded-lg border p-2 dark:border-gray-600 dark:bg-gray-900">
                    <option value="none">Tanpa lampiran</option>
                    <option value="file">File</option>
                    <option value="link">Tautan</option>
                  </select>
                </label>
                {announcementAttachment === "file" && <label className="block text-sm">Pilih file (maksimal 4 MB)
                  <input type="file" name="file" required className="mt-1 block w-full rounded-lg border p-2 text-sm dark:border-gray-600" />
                </label>}
                {announcementAttachment === "link" && <label className="block text-sm">Tautan HTTPS
                  <input type="url" name="url" required placeholder="https://" className="mt-1 w-full rounded-lg border p-2 dark:border-gray-600 dark:bg-gray-900" />
                </label>}
                <footer className="flex justify-end gap-2">
                  <button type="button" disabled={busy} onClick={() => setContentModal("")} className="rounded-lg border px-4 py-2 text-sm dark:border-gray-600">Batal</button>
                  <button disabled={busy} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{busy ? "Menyimpan..." : "Terbitkan Pengumuman"}</button>
                </footer>
              </form>
            ) : (
              <PrismaContentManager
                resource={contentModal === "materi" ? "materi" : contentModal === "tugas" ? "tugas" : "asesmen"}
                classes={contentClasses}
                subjects={contentSubjects}
                teacherAssignments={contentAssignments}
                mapelRequired
                initialClassIds={[classId]}
                initialMapelId={contentAssignments.find((item) => item.kelasId === classId)?.mapelId || ""}
                initialAssessmentType={contentModal === "kuis" ? "KUIS" : "UJIAN"}
                onCreated={() => setContentModal("")}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
