"use client";

import { useEffect, useRef, useState } from "react";

type Question = { id: string; pertanyaan: string; tipe: "PILIHAN_GANDA" | "CHECKBOX" | "ESSAY"; pilihan: string[] };
type Answer = number | number[] | string;
type Result = { skor: number | null; jumlahBenar: number; jumlahSoal: number; menungguPenilaian: boolean };

function clock(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

export default function PrismaExamRunner({
  assessmentId,
  title,
  questions,
  remainingSeconds,
  initialAnswers = {},
  submitUrl = `/api/ujian/${assessmentId}/submit`,
  draftUrl = `/api/ujian/${assessmentId}/draft`,
}: {
  assessmentId: string;
  title: string;
  questions: Question[];
  remainingSeconds: number | null;
  initialAnswers?: Record<string, number | number[] | string>;
  submitUrl?: string;
  draftUrl?: string;
}) {
  const [answers, setAnswers] = useState<Record<string, Answer>>(initialAnswers);
  const [remaining, setRemaining] = useState(remainingSeconds);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const submitted = useRef(false);
  const submitRef = useRef<(automatic?: boolean) => Promise<void>>(async () => {});
  const draftQueue = useRef<Promise<void>>(Promise.resolve());
  const draftTimer = useRef<number | null>(null);

  useEffect(() => {
    if (draftTimer.current !== null) window.clearTimeout(draftTimer.current);
    draftTimer.current = window.setTimeout(() => {
      void persistDraft(answers).catch((saveError: Error) => setError(saveError.message));
    }, 500);
    return () => {
      if (draftTimer.current !== null) window.clearTimeout(draftTimer.current);
    };
  }, [answers, draftUrl]);

  function persistDraft(snapshot: Record<string, Answer>) {
    const request = draftQueue.current.catch(() => {}).then(async () => {
      const response = await fetch(draftUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jawaban: snapshot }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Draf gagal disimpan ke server.");
      setError("");
    });
    draftQueue.current = request;
    return request;
  }

  async function submit(automatic = false) {
    if (submitted.current) return;
    submitted.current = true;
    if (draftTimer.current !== null) window.clearTimeout(draftTimer.current);
    setSending(true);
    setError("");
    try {
      await persistDraft(answers);
      const response = await fetch(submitUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otomatis: automatic }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Jawaban gagal dikirim.");
      setResult(payload);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Jawaban gagal dikirim.");
      submitted.current = false;
      setSending(false);
      return;
    }
    setSending(false);
  }
  submitRef.current = submit;

  useEffect(() => {
    if (remaining == null || result) return;
    if (remaining <= 0) {
      void submitRef.current(true);
      return;
    }
    const timer = window.setInterval(() => {
      setRemaining((value) => {
        if (value == null || value <= 1) {
          window.clearInterval(timer);
          void submitRef.current(true);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [remaining, result]);

  if (result) {
    return (
      <section className="rounded-xl border bg-white p-8 text-center">
        <h2 className="text-xl font-semibold">Percobaan terkirim</h2>
        {result.menungguPenilaian
          ? <p className="mt-2 text-gray-600">Jawaban esai menunggu penilaian Guru.</p>
          : <p className="mt-2 text-gray-600">Nilai: {result.skor} · Benar {result.jumlahBenar} dari {result.jumlahSoal}</p>}
      </section>
    );
  }

  function setChoice(question: Question, index: number, checked: boolean) {
    setAnswers((current) => {
      if (question.tipe === "CHECKBOX") {
        const selected = Array.isArray(current[question.id]) ? current[question.id] as number[] : [];
        return { ...current, [question.id]: checked ? [...new Set([...selected, index])] : selected.filter((item) => item !== index) };
      }
      return { ...current, [question.id]: index };
    });
  }

  return (
    <div>
      <header className="sticky top-0 mb-4 flex items-center justify-between rounded-xl border bg-white p-4">
        <h2 className="font-semibold">{title}</h2>
        {remaining != null && <p aria-live="polite" className={remaining < 60 ? "font-semibold text-status-pending" : "font-semibold text-brand"}>⏱ {clock(remaining)}</p>}
      </header>
      {error && <p role="alert" className="mb-4 text-sm text-status-pending">{error}</p>}
      <div className="space-y-4">
        {questions.map((question, index) => (
          <fieldset key={question.id} className="rounded-xl border bg-white p-4">
            <legend className="mb-3 font-medium">{index + 1}. {question.pertanyaan}</legend>
            {question.tipe === "ESSAY" ? (
              <textarea rows={4} maxLength={20000} disabled={sending} value={typeof answers[question.id] === "string" ? answers[question.id] as string : ""}
                onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))}
                className="w-full rounded-lg border p-3" aria-label={`Jawaban soal ${index + 1}`} />
            ) : (
              <div className="space-y-2">
                {question.pilihan.map((choice, choiceIndex) => {
                  const checked = question.tipe === "CHECKBOX"
                    ? Array.isArray(answers[question.id]) && (answers[question.id] as number[]).includes(choiceIndex)
                    : answers[question.id] === choiceIndex;
                  return (
                    <label key={choiceIndex} className="flex cursor-pointer items-center gap-3 rounded-lg border p-3">
                      <input type={question.tipe === "CHECKBOX" ? "checkbox" : "radio"} name={`question-${question.id}`}
                        checked={checked} disabled={sending} onChange={(event) => setChoice(question, choiceIndex, event.target.checked)} />
                      {choice}
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>
        ))}
      </div>
      <button type="button" disabled={sending} onClick={() => void submit(false)}
        className="mt-5 w-full rounded-lg bg-brand px-4 py-3 font-medium text-white disabled:opacity-50">
        {sending ? "Mengirim..." : "Selesai & Kirim Jawaban"}
      </button>
    </div>
  );
}
