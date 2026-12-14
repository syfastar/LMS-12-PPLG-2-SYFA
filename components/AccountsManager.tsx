"use client";

import { FormEvent, useState } from "react";

type Account = {
  id: string;
  nama: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
};

const roleOptions = [
  ["ADMIN", "Admin"],
  ["SUPER_ADMIN", "Super Admin"],
  ["KEPSEK", "Kepala Sekolah"],
  ["KURIKULUM", "Kurikulum"],
  ["GURU", "Guru"],
  ["SISWA", "Siswa"],
];

export default function AccountsManager({ initialUsers, allowPrivilegedRoles }: { initialUsers: Account[]; allowPrivilegedRoles: boolean }) {
  const [users, setUsers] = useState(initialUsers);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [role, setRole] = useState("GURU");
  const availableRoles = allowPrivilegedRoles
    ? roleOptions
    : roleOptions.filter(([value]) => value === "SISWA" || value === "GURU");

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setMessage("");
    setError("");

    const formData = new FormData(form);
    const response = await fetch("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(formData.entries())),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(payload.error || "Akun gagal dibuat.");
      setSaving(false);
      return;
    }
    setUsers((current) => [payload.user, ...current]);
    form.reset();
    setRole("GURU");
    setMessage("Akun berhasil dibuat.");
    setSaving(false);
  }

  async function setStatus(account: Account) {
    const status = account.status === "AKTIF" ? "NONAKTIF" : "AKTIF";
    setError("");
    setMessage("");
    const response = await fetch(`/api/admin/accounts/${account.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(payload.error || "Status akun gagal diubah.");
      return;
    }
    setUsers((current) => current.map((item) => item.id === account.id ? payload.user : item));
  }

  return (
    <div className="space-y-6">
      <form onSubmit={createAccount} className="grid gap-4 rounded-xl border bg-white p-5 md:grid-cols-2">
        <label className="text-sm">Nama
          <input name="nama" required maxLength={150} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>
        <label className="text-sm">Email login
          <input name="email" type="email" required maxLength={191} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>
        <label className="text-sm">Role
          <select name="role" value={role} onChange={(event) => setRole(event.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2">
            {availableRoles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {role === "SISWA" && <label className="text-sm">NIS
          <input name="nis" required maxLength={30} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>}
        {role !== "SISWA" && <label className="text-sm">NIK (opsional)
          <input name="nik" maxLength={30} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>}
        <label className="text-sm">Password awal (minimal 12 karakter)
          <input name="password" type="password" required minLength={12} maxLength={200} autoComplete="new-password" className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>
        <div className="flex items-end">
          <button disabled={saving} className="rounded-lg bg-brand px-5 py-2.5 font-medium text-white disabled:opacity-50">
            {saving ? "Menyimpan..." : "Buat akun"}
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-status-pending md:col-span-2">{error}</p>}
        {message && <p role="status" className="text-sm text-status-done md:col-span-2">{message}</p>}
      </form>

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500">
            <tr><th className="p-3">Nama</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Aksi</th></tr>
          </thead>
          <tbody>
            {users.map((account) => (
              <tr key={account.id} className="border-t">
                <td className="p-3">{account.nama}</td>
                <td className="p-3">{account.email}</td>
                <td className="p-3">{account.role}</td>
                <td className="p-3">{account.status}</td>
                <td className="p-3">
                  <button type="button" onClick={() => setStatus(account)} className="rounded border px-3 py-1 hover:bg-gray-50">
                    {account.status === "AKTIF" ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-gray-500">Belum ada akun.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
