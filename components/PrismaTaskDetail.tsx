"use client";

import { FormEvent, useState } from "react";

type Submission = {
  id: string;
  actor: string;
  role: string;
  status: string;
  jawaban: string | null;
  submittedAt: string | null;
  nilai: number | null;
};

export default function PrismaTaskDetail({
  taskId,
  title,
  description,
  canAttempt,
  actorRole,
  submitUrl = `/api/admin/tugas/${taskId}/submit`,
  existingSubmission,
  submissions,
}: {
  taskId: string;
  title: string;
  description: string | null;
  canAttempt: boolean;
  actorRole: string;
  submitUrl?: string;
  existingSubmission: Submission | null;
  submissions: Submission[];
}) {
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(existingSubmission);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch(submitUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jawaban: answer }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(payload.error || "Jawaban gagal dikirim.");
      setSaving(false);
      return;
    }
    setSubmitted({ ...payload, actor: "Akun saya", role: actorRole, jawaban: answer, nilai: null });
    setAnswer("");
    setSaving(false);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-white p-5">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-3 whitespace-pre-wrap text-gray-700">{description || "Tidak ada instruksi tambahan."}</p>
        {canAttempt && (
          <div className="mt-5 border-t pt-4">
            <h2 className="font-semibold">Mode mencoba sebagai akun Admin/Super Admin</h2>
            {submitted ? (
              <p className="mt-2 text-sm text-gray-600">Percobaan akunmu sudah tersimpan terpisah dari submission siswa ({submitted.status}).</p>
            ) : (
              <form onSubmit={submit} className="mt-3">
                <textarea required maxLength={20000} rows={4} value={answer} onChange={(event) => setAnswer(event.target.value)}
                  aria-label="Jawaban tugas sebagai Admin" className="w-full rounded-lg border p-3" />
                {error && <p role="alert" className="mt-2 text-sm text-status-pending">{error}</p>}
                <button disabled={saving} className="mt-3 rounded-lg bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">
                  {saving ? "Mengirim..." : "Kirim sebagai akun saya"}
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-white p-5">
        <h2 className="mb-3 font-semibold">Submission & Percobaan ({submissions.length})</h2>
        <div className="space-y-3">
          {submissions.map((item) => (
            <article key={item.id} className="rounded-lg border p-4">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <p className="font-medium">{item.actor} <span className="text-gray-500">· {item.role}</span></p>
                <p className="text-gray-500">{item.status}{item.nilai == null ? "" : ` · Nilai ${item.nilai}`}</p>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{item.jawaban || "Belum ada jawaban."}</p>
            </article>
          ))}
          {submissions.length === 0 && <p className="text-sm text-gray-500">Belum ada pengumpulan.</p>}
        </div>
      </section>
    </div>
  );
}
