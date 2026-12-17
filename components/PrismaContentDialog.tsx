"use client";

import { useId, useState } from "react";
import PrismaContentManager from "@/components/PrismaContentManager";

type Option = { id: string; label: string };
type Resource = "materi" | "tugas" | "asesmen";

const resourceLabels: Record<Resource, string> = {
  materi: "Materi",
  tugas: "Tugas",
  asesmen: "Asesmen",
};

export default function PrismaContentDialog({
  resource,
  classes,
  subjects,
  teacherAssignments,
  mapelRequired,
}: {
  resource: Resource;
  classes: Option[];
  subjects: Option[];
  teacherAssignments: Array<{ kelasId: string; mapelId: string }>;
  mapelRequired: boolean;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const label = resourceLabels[resource];

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mb-5 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-90">
        <span aria-hidden="true">+</span> Buat {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button type="button" aria-label="Tutup" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/50" />
          <section role="dialog" aria-modal="true" aria-labelledby={titleId} className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-gray-900 sm:p-7">
            <header className="mb-5 flex items-center justify-between gap-4">
              <h2 id={titleId} className="text-xl font-semibold">Buat {label}</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border px-3 py-1.5 text-sm dark:border-gray-600">Tutup</button>
            </header>
            <PrismaContentManager
              resource={resource}
              classes={classes}
              subjects={subjects}
              teacherAssignments={teacherAssignments}
              mapelRequired={mapelRequired}
              onCreated={() => setOpen(false)}
              showAssessmentImport={resource === "asesmen"}
            />
          </section>
        </div>
      )}
    </>
  );
}
