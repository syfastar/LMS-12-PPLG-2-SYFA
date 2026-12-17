"use client";

import { useEffect, useId, useRef, useState } from "react";

type ClassOption = { id: string; label: string };

export default function ClassMultiSelect({
  classes,
  selectedIds,
  onChange,
  label = "Target kelas (opsional, bisa pilih lebih dari satu)",
  emptyMessage = "Pilih mata pelajaran untuk melihat kelas yang diampu.",
}: {
  classes: ClassOption[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  label?: string;
  emptyMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  function toggleClass(id: string) {
    onChange(selectedIds.includes(id)
      ? selectedIds.filter((selectedId) => selectedId !== id)
      : [...selectedIds, id]);
  }

  return (
    <div ref={rootRef} className="space-y-2">
      <span className="block text-sm font-medium">{label}</span>
      <div className="relative">
        <button
          type="button"
          disabled={!classes.length}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((current) => !current)}
          className="flex w-full items-center justify-between rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-left text-sm dark:border-gray-600 dark:bg-gray-900"
        >
          <span>{classes.length ? "+ Tambah kelas" : "Kelas belum tersedia"}</span>
          <span aria-hidden="true" className="text-gray-500">{open ? "⌃" : "⌄"}</span>
        </button>
        {open && classes.length > 0 && (
          <div id={listId} className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl dark:border-gray-600 dark:bg-gray-800">
            {classes.map((kelas) => (
              <label key={kelas.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(kelas.id)}
                  onChange={() => toggleClass(kelas.id)}
                  className="accent-brand"
                />
                <span>{kelas.label}</span>
              </label>
            ))}
          </div>
        )}
      </div>
      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {selectedIds.map((id) => {
            const kelas = classes.find((item) => item.id === id);
            if (!kelas) return null;
            return (
              <span key={id} className="inline-flex items-center gap-1 rounded-full bg-brand-light px-3 py-1 text-sm font-medium text-brand-dark">
                {kelas.label}
                <button type="button" onClick={() => toggleClass(id)} aria-label={`Hapus target ${kelas.label}`} className="rounded-full px-1 hover:bg-brand/10">
                  ×
                </button>
              </span>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {classes.length ? "Belum memilih target; konten ini tetap bisa disimpan tanpa kelas." : emptyMessage}
        </p>
      )}
    </div>
  );
}
