"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type ClassActivity = {
  id: string;
  type: "pengumuman" | "materi" | "tugas" | "asesmen";
  title: string;
  content: string | null;
  subject: string | null;
  author: string;
  createdAt: string;
  deadline: string | null;
  href: string | null;
  fileUrl: string | null;
};

const filters: Array<{ value: ClassActivity["type"] | "semua"; label: string }> = [
  { value: "semua", label: "Semua" },
  { value: "pengumuman", label: "Pengumuman" },
  { value: "materi", label: "Materi" },
  { value: "tugas", label: "Tugas" },
  { value: "asesmen", label: "Asesmen" },
];

const typeLabels: Record<ClassActivity["type"], string> = {
  pengumuman: "Pengumuman",
  materi: "Materi",
  tugas: "Tugas",
  asesmen: "Asesmen",
};

function safeFileUrl(value: string) {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? value : null;
  } catch {
    return null;
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" });
}

export default function PrismaClassActivity({ activities }: { activities: ClassActivity[] }) {
  const [filter, setFilter] = useState<ClassActivity["type"] | "semua">("semua");
  const visibleActivities = useMemo(
    () => activities.filter((activity) => filter === "semua" || activity.type === filter),
    [activities, filter],
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <div className="border-b border-gray-100 p-5 dark:border-gray-700">
        <h2 className="text-lg font-semibold">Aktivitas Kelas</h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Pengumuman dan konten yang memang ditujukan untuk kelas ini.</p>
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 sm:grid-cols-5 dark:bg-gray-900" aria-label="Filter aktivitas kelas">
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              aria-pressed={filter === item.value}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                filter === item.value
                  ? "bg-brand text-white shadow-sm"
                  : "text-gray-600 hover:bg-white dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      {visibleActivities.length === 0 ? (
        <p className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">Belum ada aktivitas pada kategori ini.</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-700">
          {visibleActivities.map((activity) => {
            const fileUrl = activity.fileUrl ? safeFileUrl(activity.fileUrl) : null;
            return (
              <li key={`${activity.type}-${activity.id}`} className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-brand-light px-2.5 py-1 text-xs font-medium text-brand-dark">{typeLabels[activity.type]}</span>
                  {activity.subject && <span className="text-xs text-gray-500 dark:text-gray-400">{activity.subject}</span>}
                </div>
                <h3 className="mt-2 font-semibold">{activity.href ? <Link href={activity.href} className="hover:text-brand">{activity.title}</Link> : activity.title}</h3>
                {activity.content && <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600 dark:text-gray-300">{activity.content}</p>}
                <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                  {activity.author} · {formatDate(activity.createdAt)}
                  {activity.deadline && ` · Tenggat ${formatDate(activity.deadline)}`}
                </p>
                {fileUrl && (
                  <a href={fileUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-medium text-brand underline underline-offset-2">
                    Buka materi / lampiran
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
