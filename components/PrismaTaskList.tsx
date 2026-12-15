"use client";

import { FormEvent, useState } from "react";

type Task = {
  id: string;
  judul: string;
  mataPelajaran: string;
  deskripsi: string;
  deadline: string | null;
  status: string;
  nilai: number | null;
  fileUrl: string | null;
  fileName: string | null;
};

function formatDeadline(value: string | null) {
  if (!value) return "Tidak ditentukan";
  return new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default function PrismaTaskList({ initialTasks }: { initialTasks: Task[] }) {
  const [tasks, setTasks] = useState(initialTasks);
  const [openId, setOpenId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>, taskId: string) {
    event.preventDefault();
    setSavingId(taskId);
    setError("");
    const response = await fetch(`/api/tugas/${taskId}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jawaban: answers[taskId] || "" }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(result.error || "Pengumpulan gagal.");
      setSavingId(null);
      return;
    }
    setTasks((current) => current.map((task) => task.id === taskId
      ? { ...task, status: result.status }
      : task));
    setOpenId(null);
    setSavingId(null);
  }

  return (
    <div className="space-y-4">
      {tasks.map((task) => (
        <article key={task.id} className="rounded-xl border bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-medium">{task.judul}</h2>
              <p className="text-sm text-gray-500">{task.mataPelajaran} · Deadline: {formatDeadline(task.deadline)}</p>
              {task.nilai != null && <p className="text-sm text-status-done">Nilai: {task.nilai}</p>}
            </div>
            {task.status === "Belum Dikumpulkan" ? (
              <button type="button" onClick={() => { setOpenId(openId === task.id ? null : task.id); setError(""); }}
                className="rounded-lg bg-brand px-4 py-2 text-sm text-white hover:bg-brand-dark">
                Kumpulkan
              </button>
            ) : <span className="rounded-full bg-gray-100 px-3 py-1 text-xs">{task.status}</span>}
          </div>
          {task.deskripsi && <p className="mt-3 whitespace-pre-wrap text-sm text-gray-600">{task.deskripsi}</p>}
          {task.fileUrl && (
            <a href={task.fileUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-medium text-brand underline underline-offset-2">
              Buka lampiran{task.fileName ? `: ${task.fileName}` : ""}
            </a>
          )}
          {openId === task.id && (
            <form onSubmit={(event) => submit(event, task.id)} className="mt-4 border-t pt-4">
              <label className="block text-sm">
                Jawaban atau tautan
                <textarea required maxLength={20000} rows={4} value={answers[task.id] || ""}
                  onChange={(event) => setAnswers((current) => ({ ...current, [task.id]: event.target.value }))}
                  className="mt-1 w-full rounded-lg border p-3" />
              </label>
              {error && <p role="alert" className="mt-2 text-sm text-status-pending">{error}</p>}
              <button disabled={savingId === task.id} className="mt-3 rounded-lg bg-brand px-4 py-2 text-sm text-white disabled:opacity-50">
                {savingId === task.id ? "Mengirim..." : "Kirim Tugas"}
              </button>
            </form>
          )}
        </article>
      ))}
      {tasks.length === 0 && <p className="text-gray-500">Belum ada tugas yang dipublikasikan untuk akunmu.</p>}
    </div>
  );
}
