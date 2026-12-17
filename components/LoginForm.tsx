"use client";

import { useState } from "react";
import Link from "next/link";

const accountTypes = [
  { value: "admin", label: "Admin", description: "Admin, Super Admin, Kepsek, Kurikulum" },
  { value: "guru", label: "Guru", description: "Akun guru" },
  { value: "siswa", label: "Siswa", description: "Masuk dengan NIS" },
] as const;

export default function LoginForm({ showDemo = false }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState("siswa");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password, accountType }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal masuk");
      window.location.href = data.redirect || "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex">
      <div className="hidden md:flex w-1/2 bg-sidebar text-white flex-col justify-between p-12">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-brand flex items-center justify-center font-bold">
            L
          </div>
          <div>
            <p className="font-semibold leading-tight">Lumina</p>
            <p className="text-xs text-brand leading-tight">Ruang belajar</p>
          </div>
        </div>
        <div>
          <h1 className="text-3xl font-semibold mb-3">Belajar jadi lebih mudah.</h1>
          <p className="text-white/60 max-w-sm">
            Akses materi, kumpulkan tugas, dan kerjakan ujian kapan saja dalam satu portal.
          </p>
        </div>
        <p className="text-xs text-white/40">© Lumina</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 bg-gray-50">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-brand">
            <span aria-hidden="true">←</span> Kembali ke beranda
          </Link>

          <div className="md:hidden flex items-center gap-2 mb-8">
            <div className="w-9 h-9 rounded-lg bg-brand text-white flex items-center justify-center font-bold">
              L
            </div>
            <p className="font-semibold">Lumina</p>
          </div>

          <h2 className="text-2xl font-semibold mb-1">Masuk</h2>
          <p className="text-gray-500 mb-4">Pilih jenis akun untuk melanjutkan.</p>

          <div className="mb-5 grid grid-cols-3 gap-2" aria-label="Jenis akun">
            {accountTypes.map((type) => (
              <button
                key={type.value}
                type="button"
                aria-pressed={accountType === type.value}
                onClick={() => {
                  setAccountType(type.value);
                  setError("");
                }}
                className={`rounded-lg border px-2 py-2 text-sm font-medium transition ${
                  accountType === type.value
                    ? "border-brand bg-brand text-white"
                    : "border-gray-200 bg-white text-gray-600 hover:border-brand"
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
          <p className="mb-4 text-xs text-gray-500">
            {accountTypes.find((type) => type.value === accountType)?.description}
          </p>

          <form onSubmit={handleSubmit} className="bg-white rounded-xl border p-5 space-y-4">
            <div>
              <label className="block text-sm text-gray-600 mb-1" htmlFor="login-identifier">
                {accountType === "siswa" ? "NIS" : accountType === "guru" ? "NIP" : "Username / Email"}
              </label>
              <input
                id="login-identifier"
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                placeholder={accountType === "siswa" ? "Masukkan NIS" : accountType === "guru" ? "Masukkan NIP" : "Masukkan username atau email"}
                autoFocus
                required
              />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1" htmlFor="login-password">Password</label>
              <div className="flex rounded-lg border focus-within:border-brand">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  className="min-w-0 flex-1 rounded-l-lg px-3 py-2 text-sm outline-none"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="px-3 text-sm text-gray-500" aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}>
                  {showPassword ? "Sembunyikan" : "Tampilkan"}
                </button>
              </div>
            </div>

            {error && <p className="text-sm text-status-pending">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand text-white py-2.5 rounded-lg font-medium hover:bg-brand-dark disabled:opacity-50"
            >
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </form>

          {showDemo && (
            <p className="text-xs text-gray-400 mt-4 leading-relaxed">
              Siapkan akun staf dengan password acak melalui terminal:
              <br />
              <b>npm run db:bootstrap-accounts</b>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
