"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type EssayAnswer = {
  id: string;
  soalId: string;
  urutan: number;
  pertanyaan: string;
  jawaban: string;
  nilai: number | null;
};

type EssaySubmission = {
  id: string;
  siswa: string;
  kelas: string;
  submittedAt: string;
  status: string;
  nilaiAkhir: number | null;
  answers: EssayAnswer[];
};

export default function AssessmentEssayGrading({
  assessmentId,
  initialSubmissions,
}: {
  assessmentId: string;
  initialSubmissions: EssaySubmission[];
}) {
  const router = useRouter();
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function save(submission: EssaySubmission, answer: EssayAnswer) {
    const raw = drafts[answer.id] ?? (answer.nilai == null ? "" : String(answer.nilai));
    const score = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(score) || score < 0 || score > 100) {
      setError("Masukkan nilai esai dari 0 sampai 100.");
      return;
    }

    setSavingId(answer.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/guru/asesmen/${assessmentId}/penilaian`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: submission.id, soalId: answer.soalId, nilai: score }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Nilai esai gagal disimpan.");
      setSubmissions((current) => current.map((item) => item.id === submission.id
        ? {
            ...item,
            status: result.status,
            nilaiAkhir: result.nilaiAkhir,
            answers: item.answers.map((currentAnswer) => currentAnswer.id === answer.id
              ? { ...currentAnswer, nilai: result.nilai }
              : currentAnswer),
          }
        : item));
      setDrafts((current) => {
        const next = { ...current };
        delete next[answer.id];
        return next;
      });
      setMessage("Nilai esai berhasil disimpan.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Nilai esai gagal disimpan.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border bg-white p-5">
      <div>
        <h2 className="font-semibold">Penilaian Jawaban Esai</h2>
        <p className="text-sm text-gray-500">{submissions.length} pengumpulan berisi jawaban esai.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      {submissions.map((submission) => (
        <article key={submission.id} className="space-y-4 rounded-lg border p-4">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-medium">{submission.siswa}</h3>
              <p className="text-xs text-gray-500">{submission.kelas || "Kelas belum ditentukan"} · {new Date(submission.submittedAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</p>
            </div>
            <p className="text-sm font-medium">{submission.nilaiAkhir == null ? "Menunggu penilaian" : `Nilai akhir: ${submission.nilaiAkhir}`}</p>
          </header>
          {submission.answers.map((answer) => (
            <section key={answer.id} className="rounded-lg bg-gray-50 p-3">
              <p className="text-sm font-medium">{answer.urutan}. {answer.pertanyaan}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{answer.jawaban || "Siswa tidak mengisi jawaban."}</p>
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="text-sm">Nilai (0–100)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={drafts[answer.id] ?? (answer.nilai == null ? "" : String(answer.nilai))}
                    onChange={(event) => setDrafts((current) => ({ ...current, [answer.id]: event.target.value }))}
                    className="mt-1 block w-32 rounded-lg border bg-white px-3 py-2"
                  />
                </label>
                <button
                  type="button"
                  disabled={savingId !== null}
                  onClick={() => void save(submission, answer)}
                  className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {savingId === answer.id ? "Menyimpan..." : "Simpan nilai"}
                </button>
              </div>
            </section>
          ))}
        </article>
      ))}
      {!submissions.length && <p className="text-sm text-gray-500">Belum ada jawaban esai yang dikumpulkan.</p>}
    </section>
  );
}
