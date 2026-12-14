"use client";

import { useMemo, useState } from "react";
import { formatTanggal, formatTanggalJam } from "@/lib/format";

function pad(n) {
  return String(n).padStart(2, "0");
}

function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildForm(fields, row) {
  const form = {};
  for (const f of fields) {
    if (row) {
      const v = row[f.key];
      if (f.type === "datetime") form[f.key] = toLocalInput(v);
      else if (f.type === "list") form[f.key] = (v || []).join("\n");
      else if (f.type === "password") form[f.key] = "";
      else form[f.key] = v == null ? "" : String(v);
    } else if (f.type === "datetime") {
      form[f.key] = f.defaultNow ? toLocalInput(new Date().toISOString()) : "";
    } else {
      form[f.key] = f.default != null ? String(f.default) : "";
    }
  }
  return form;
}

function buildPayload(fields, form) {
  const out = {};
  for (const f of fields) {
    const v = form[f.key];
    if (f.type === "datetime") out[f.key] = v ? new Date(v).toISOString() : "";
    else if (f.type === "list") out[f.key] = String(v || "").split("\n");
    else out[f.key] = v;
  }
  return out;
}

function renderCell(col, row) {
  const v = row[col.key];
  if (v == null || v === "") return "-";
  if (col.type === "date") return formatTanggal(v);
  if (col.type === "datetime") return formatTanggalJam(v);
  if (col.type === "list") return `${v.length} pilihan`;
  const s = String(v);
  if (col.key === "status") {
    return (
      <span
        className={`text-xs px-2 py-1 rounded-full ${
          s === "Aktif" ? "bg-status-done/10 text-status-done" : "bg-gray-200 text-gray-600"
        }`}
      >
        {s}
      </span>
    );
  }
  if (col.key === "role") {
    return <span className="text-xs px-2 py-1 rounded-full bg-brand-light text-brand-dark">{s}</span>;
  }
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
}

const inputClass =
  "w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand bg-white";

export default function ResourceManager({ resource, initialRows, refOptions }) {
  const [rows, setRows] = useState(initialRows);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [modal, setModal] = useState(null); // null | { mode: "create" | "edit", id? }
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");

  const filterOptions = resource.filterBy ? refOptions[resource.filterBy] || [] : [];

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter && String(r[resource.filterBy]) !== filter) return false;
      if (!q) return true;
      return resource.columns.some((c) => {
        const v = r[c.key];
        if (v == null) return false;
        return (Array.isArray(v) ? v.join(" ") : String(v)).toLowerCase().includes(q);
      });
    });
  }, [rows, search, filter, resource]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setForm(buildForm(resource.fields, null));
    setError("");
    setModal({ mode: "create" });
  }

  function openEdit(row) {
    setForm(buildForm(resource.fields, row));
    setError("");
    setModal({ mode: "edit", id: row.id });
  }

  async function reload() {
    const res = await fetch(`/api/admin/${resource.key}`);
    if (res.status === 401) {
      window.location.href = "/login";
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (res.ok) setRows(data.rows);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const isEdit = modal.mode === "edit";
      const res = await fetch(
        isEdit ? `/api/admin/${resource.key}/${modal.id}` : `/api/admin/${resource.key}`,
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload(resource.fields, form)),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan");
      setModal(null);
      await reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(row) {
    const msg =
      resource.deleteConfirm ||
      `Hapus ${resource.singular.toLowerCase()} ini? Data yang terkait dengannya ikut terhapus.`;
    if (!window.confirm(msg)) return;
    setPageError("");
    const res = await fetch(`/api/admin/${resource.key}/${row.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setPageError(data.error || "Gagal menghapus");
      return;
    }
    await reload();
  }

  async function handleFile(field, file) {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah file");
      setForm((prev) => ({
        ...prev,
        [field.key]: data.url,
        ...(field.sizeField ? { [field.sizeField]: data.ukuran } : {}),
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function renderField(f) {
    const common = { id: `f-${f.key}`, value: form[f.key] ?? "" };
    switch (f.type) {
      case "textarea":
        return (
          <textarea {...common} rows={4} className={inputClass} onChange={(e) => setField(f.key, e.target.value)} />
        );
      case "list":
        return (
          <textarea
            {...common}
            rows={5}
            className={inputClass}
            placeholder={"Pilihan A\nPilihan B\nPilihan C"}
            onChange={(e) => setField(f.key, e.target.value)}
          />
        );
      case "number":
        return (
          <input
            {...common}
            type="number"
            min={f.min ?? undefined}
            max={f.max ?? undefined}
            className={inputClass}
            onChange={(e) => setField(f.key, e.target.value)}
          />
        );
      case "datetime":
        return (
          <input {...common} type="datetime-local" className={inputClass} onChange={(e) => setField(f.key, e.target.value)} />
        );
      case "select":
        return (
          <select {...common} className={inputClass} onChange={(e) => setField(f.key, e.target.value)}>
            {f.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        );
      case "ref":
        return (
          <select {...common} className={inputClass} onChange={(e) => setField(f.key, e.target.value)}>
            <option value="">— pilih —</option>
            {(refOptions[f.key] || []).map((o) => (
              <option key={o.value} value={String(o.value)}>
                {o.label}
              </option>
            ))}
          </select>
        );
      case "password":
        return (
          <input
            {...common}
            type="password"
            autoComplete="new-password"
            className={inputClass}
            placeholder={modal?.mode === "edit" ? "Kosongkan jika tidak diubah" : ""}
            onChange={(e) => setField(f.key, e.target.value)}
          />
        );
      case "file":
        return (
          <div className="space-y-2">
            <input
              {...common}
              type="text"
              className={inputClass}
              placeholder="https://... atau unggah file di bawah"
              onChange={(e) => setField(f.key, e.target.value)}
            />
            <input
              type="file"
              disabled={uploading}
              onChange={(e) => handleFile(f, e.target.files?.[0])}
              className="block w-full text-sm text-gray-500 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-light file:px-3 file:py-2 file:text-sm file:text-brand-dark hover:file:bg-brand/20"
            />
            {uploading && <p className="text-xs text-gray-500">Mengunggah...</p>}
          </div>
        );
      default:
        return (
          <input
            {...common}
            type="text"
            className={inputClass}
            placeholder={f.placeholder || ""}
            onChange={(e) => setField(f.key, e.target.value)}
          />
        );
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input
          className="border rounded-lg px-3 py-2 text-sm bg-white w-64 focus:outline-none focus:border-brand"
          placeholder="Cari..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {resource.filterBy && (
          <select
            className="border rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-brand"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">{resource.filterLabel || "Semua"}</option>
            {filterOptions.map((o) => (
              <option key={o.value} value={String(o.value)}>
                {o.label}
              </option>
            ))}
          </select>
        )}
        <div className="flex-1" />
        {!resource.readOnly && (
          <button
            onClick={openCreate}
            className="bg-brand text-white text-sm px-4 py-2 rounded-lg hover:bg-brand-dark"
          >
            + Tambah {resource.singular}
          </button>
        )}
      </div>

      {pageError && <p className="text-sm text-status-pending mb-3">{pageError}</p>}

      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-gray-400 text-xs">
            <tr>
              {resource.columns.map((c) => (
                <th key={c.key} className="text-left font-normal px-4 py-2 uppercase">
                  {c.label}
                </th>
              ))}
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.id} className="border-t">
                {resource.columns.map((c) => (
                  <td key={c.key} className="px-4 py-3 align-top">
                    {renderCell(c, row)}
                  </td>
                ))}
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {!resource.readOnly && (
                    <button
                      onClick={() => openEdit(row)}
                      className="text-sm text-brand hover:text-brand-dark mr-3"
                    >
                      Ubah
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(row)}
                    className="text-sm text-status-pending hover:opacity-80"
                  >
                    {resource.deleteLabel}
                  </button>
                </td>
              </tr>
            ))}
            {visibleRows.length === 0 && (
              <tr>
                <td colSpan={resource.columns.length + 1} className="px-4 py-8 text-center text-gray-400">
                  Belum ada data.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6"
          >
            <p className="text-lg font-semibold mb-4">
              {modal.mode === "create" ? "Tambah" : "Ubah"} {resource.singular}
            </p>

            <div className="space-y-4">
              {resource.fields.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`f-${f.key}`} className="block text-sm text-gray-600 mb-1">
                    {f.label}
                    {f.required && !(f.type === "password" && modal.mode === "edit") && (
                      <span className="text-status-pending"> *</span>
                    )}
                  </label>
                  {renderField(f)}
                  {f.help && <p className="text-xs text-gray-400 mt-1">{f.help}</p>}
                </div>
              ))}
            </div>

            {error && <p className="text-sm text-status-pending mt-4">{error}</p>}

            <div className="flex justify-end gap-2 mt-6">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="bg-gray-100 text-gray-600 text-sm px-4 py-2 rounded-lg hover:bg-gray-200"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="bg-brand text-white text-sm px-4 py-2 rounded-lg hover:bg-brand-dark disabled:opacity-50"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
