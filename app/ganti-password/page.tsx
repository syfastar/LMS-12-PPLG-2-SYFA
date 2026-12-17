"use client";

import { FormEvent, useState } from "react";

export default function ChangePasswordPage() {
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: form.get("currentPassword"),
        newPassword: form.get("newPassword"),
        confirmation: form.get("confirmation"),
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(payload.error || "Password gagal diganti.");
      setSaving(false);
      return;
    }
    const roleRedirect = payload.redirect || "/";
    window.location.href = roleRedirect;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border bg-white p-6 shadow-lg">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Keamanan akun</p>
          <h1 className="mt-1 text-xl font-semibold">Buat password baru</h1>
          <p className="mt-1 text-sm text-gray-500">Password saat ini bersifat sementara. Buat password baru untuk melanjutkan.</p>
        </div>
        {["currentPassword", "newPassword", "confirmation"].map((name) => (
          <label key={name} className="block text-sm">
            {name === "currentPassword" ? "Password sementara" : name === "newPassword" ? "Password baru" : "Ulangi password baru"}
            <span className="mt-1 flex rounded-lg border">
              <input name={name} type={show ? "text" : "password"} required minLength={12} maxLength={200} autoComplete={name === "currentPassword" ? "current-password" : "new-password"} className="min-w-0 flex-1 rounded-l-lg px-3 py-2.5 outline-none" />
              <button type="button" onClick={() => setShow((visible) => !visible)} className="px-3 text-xs text-gray-500">{show ? "Sembunyikan" : "Tampilkan"}</button>
            </span>
          </label>
        ))}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button disabled={saving} className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
          {saving ? "Menyimpan..." : "Simpan password baru"}
        </button>
      </form>
    </main>
  );
}
