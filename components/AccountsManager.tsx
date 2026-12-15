"use client";

import { FormEvent, useState } from "react";
import { downloadCsv } from "@/components/csvDownload";

type Account = {
  id: string;
  nama: string;
  email: string;
  nis: string | null;
  nip: string | null;
  role: string;
  status: string;
  createdAt: string;
  kelasReferensiId: string | null;
  kelasReferensi: { id: string; label: string } | null;
};

type RombelOption = { id: string; label: string; jenjang: string; kelas: string | null };

type Credential = {
  row: number;
  nama: string;
  email: string;
  nis?: string;
  nip?: string;
  kelasRombel?: string;
  password: string;
};

type ImportIssue = { row: number; reason: string };

const roleOptions = [
  ["ADMIN", "Admin"],
  ["SUPER_ADMIN", "Super Admin"],
  ["KEPSEK", "Kepala Sekolah"],
  ["KURIKULUM", "Kurikulum"],
  ["GURU", "Guru"],
  ["SISWA", "Siswa"],
];

export default function AccountsManager({
  initialUsers,
  availableRombels,
  allowPrivilegedRoles,
}: {
  initialUsers: Account[];
  availableRombels: RombelOption[];
  allowPrivilegedRoles: boolean;
}) {
  const [users, setUsers] = useState(initialUsers);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importRole, setImportRole] = useState<"SISWA" | "GURU">("SISWA");
  const [credentialRole, setCredentialRole] = useState<"SISWA" | "GURU">("SISWA");
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [importIssues, setImportIssues] = useState<ImportIssue[]>([]);
  const [role, setRole] = useState("GURU");
  const [kelasReferensiId, setKelasReferensiId] = useState("");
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
    setKelasReferensiId("");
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
    setUsers((current) => current.map((item) => item.id === account.id ? { ...item, ...payload.user } : item));
  }

  async function importAccounts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setImporting(true);
    setError("");
    setMessage("");
    setCredentials([]);
    setImportIssues([]);
    try {
      const formData = new FormData(form);
      formData.set("role", importRole);
      const response = await fetch("/api/admin/accounts/import", { method: "POST", body: formData });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Impor akun gagal.");

      const newCredentials: Credential[] = payload.credentials || [];
      setCredentials(newCredentials);
      setCredentialRole(importRole);
      setImportIssues(payload.issues || []);
      const accountsResponse = await fetch("/api/admin/accounts");
      const accountsPayload = await accountsResponse.json().catch(() => ({}));
      if (!accountsResponse.ok) throw new Error(accountsPayload.error || "Akun dibuat, tetapi daftar akun gagal dimuat ulang.");
      setUsers(accountsPayload.users);
      setMessage(`Berhasil membuat ${payload.created} akun; ${payload.skipped} baris dilewati.`);
      form.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impor akun gagal.");
    } finally {
      setImporting(false);
    }
  }

  function downloadCredentials() {
    downloadCsv(
      `akun-${credentialRole.toLowerCase()}-password-awal.csv`,
      ["Baris", "Nama", "Email", credentialRole === "SISWA" ? "NIS" : "NIP", "Kelas/Rombel", "Password awal"],
      credentials.map((item) => [item.row, item.nama, item.email, item.nis || item.nip || "", item.kelasRombel || "", item.password]),
    );
  }

  function downloadAccountList() {
    downloadCsv(
      "daftar-akun.csv",
      ["Nama", "Email", "Role", "NIS", "NIP", "Kelas/Rombel", "Status", "Dibuat"],
      users.map((item) => [item.nama, item.email, item.role, item.nis, item.nip, item.kelasReferensi?.label, item.status, item.createdAt]),
    );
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
          <select name="role" value={role} onChange={(event) => { setRole(event.target.value); setKelasReferensiId(""); }} className="mt-1 w-full rounded-lg border px-3 py-2">
            {availableRoles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {role === "SISWA" && <label className="text-sm">NIS
          <input name="nis" required maxLength={30} className="mt-1 w-full rounded-lg border px-3 py-2" />
        </label>}
        {role === "SISWA" && <label className="text-sm">Kelas / Rombel
          <select
            name="kelasReferensiId"
            value={kelasReferensiId}
            onChange={(event) => setKelasReferensiId(event.target.value)}
            required
            className="mt-1 w-full rounded-lg border bg-white px-3 py-2"
          >
            <option value="">Pilih kelas / rombel</option>
            {availableRombels.map((rombel) => (
              <option key={rombel.id} value={rombel.id}>
                {rombel.label} · {rombel.jenjang}{rombel.kelas ? "" : " · kelas belum dibuat"}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-gray-500">
            {availableRombels.length
              ? "Siswa akan otomatis masuk ke kelas pembelajaran jika kelasnya sudah dibuat."
              : "Belum ada rombel. Tambahkan rombel terlebih dahulu sebelum membuat akun siswa."}
          </span>
        </label>}
        {role === "GURU" && <label className="text-sm">NIP
          <input name="nip" required maxLength={30} className="mt-1 w-full rounded-lg border px-3 py-2" />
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

      <section className="space-y-4 rounded-xl border bg-white p-5">
        <div>
          <h2 className="font-semibold">Impor akun dari spreadsheet</h2>
          <p className="mt-1 text-sm text-gray-500">
            File .xlsx atau .csv, maksimal 5 MB dan {importRole === "SISWA" ? "50 siswa" : "50 guru"} per impor.
            Email dan {importRole === "SISWA" ? "NIS" : "NIP"} wajib tersedia.
          </p>
        </div>
        <form onSubmit={importAccounts} className="grid gap-3 md:grid-cols-[180px_1fr_auto] md:items-end">
          <label className="text-sm">Jenis akun
            <select
              value={importRole}
              onChange={(event) => setImportRole(event.target.value as "SISWA" | "GURU")}
              className="mt-1 w-full rounded-lg border px-3 py-2"
            >
              <option value="SISWA">Siswa</option>
              <option value="GURU">Guru</option>
            </select>
          </label>
          <label className="text-sm">File data
            <input name="file" type="file" accept=".xlsx,.csv" required className="mt-1 block w-full rounded-lg border p-2 text-sm" />
          </label>
          <button disabled={importing} className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
            {importing ? "Mengimpor..." : "Impor akun"}
          </button>
        </form>
        <p className="text-xs text-gray-500">
          Header dikenali otomatis: <b>Nama, Email, {importRole === "SISWA" ? "NIS, Kelas/Rombel" : "NIP"}</b>.
          NIS/NIP sebaiknya diformat sebagai teks supaya angka nol di depan tidak terhapus. Duplikat dilewati.
          Untuk Siswa, kolom Kelas/Rombel berisi label rombel atau ID Rombel.
          Password acak ditampilkan satu kali setelah akun berhasil dibuat.
        </p>
        {error && <p role="alert" className="text-sm text-status-pending">{error}</p>}
        {message && <p role="status" className="text-sm text-status-done">{message}</p>}
        {importIssues.length > 0 && (
          <ul className="max-h-48 list-inside list-disc overflow-auto rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            {importIssues.map((item) => <li key={`${item.row}-${item.reason}`}>Baris {item.row}: {item.reason}</li>)}
          </ul>
        )}
        {credentials.length > 0 && (
          <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-medium text-amber-950">Simpan password awal sekarang</h3>
                <p className="text-xs text-amber-900">Password tidak dapat ditampilkan lagi setelah meninggalkan halaman ini.</p>
              </div>
              <button type="button" onClick={downloadCredentials} className="rounded-lg border border-amber-500 px-3 py-2 text-sm font-medium text-amber-950">
                Unduh kredensial CSV
              </button>
            </div>
            <div className="max-h-72 overflow-auto rounded border bg-white">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-gray-50"><tr><th className="p-2">Nama</th><th className="p-2">Email</th><th className="p-2">{credentialRole === "SISWA" ? "NIS" : "NIP"}</th><th className="p-2">Kelas/Rombel</th><th className="p-2">Password awal</th></tr></thead>
                <tbody>{credentials.map((item) => <tr key={`${item.row}-${item.email}`} className="border-t"><td className="p-2">{item.nama}</td><td className="p-2">{item.email}</td><td className="p-2">{item.nis || item.nip}</td><td className="p-2">{item.kelasRombel || "—"}</td><td className="p-2 font-mono">{item.password}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <div className="overflow-x-auto rounded-xl border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <h2 className="font-semibold">Daftar akun</h2>
          <button type="button" onClick={downloadAccountList} className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50">
            Ekspor daftar CSV
          </button>
        </div>
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500">
            <tr><th className="p-3">Nama</th><th className="p-3">Email</th><th className="p-3">NIS/NIP</th><th className="p-3">Kelas/Rombel</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Aksi</th></tr>
          </thead>
          <tbody>
            {users.map((account) => (
              <tr key={account.id} className="border-t">
                <td className="p-3">{account.nama}</td>
                <td className="p-3">{account.email}</td>
                <td className="p-3">{account.nis || account.nip || "—"}</td>
                <td className="p-3">{account.kelasReferensi?.label || "—"}</td>
                <td className="p-3">{account.role}</td>
                <td className="p-3">{account.status}</td>
                <td className="p-3">
                  <button type="button" onClick={() => setStatus(account)} className="rounded border px-3 py-1 hover:bg-gray-50">
                    {account.status === "AKTIF" ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-gray-500">Belum ada akun.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
